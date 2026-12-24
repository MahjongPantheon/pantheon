/*
 * This file is part of Pantheon.
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
 * GNU General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with this program. If not, see <https://www.gnu.org/licenses/>.
 */

import { vi } from 'vitest';
import { PantheonTournamentState, PantheonTournamentTable } from 'tsclients/proto/mimir.pb';
import { RedisClientMock } from '../../util/RedisClient';
import {
  tournamentChanges,
  lobbyEventsEgress,
  playerInLobby,
  playerInGame,
  gameData,
  type LobbyEventsEgressType,
} from '../../util/redisSchema';
import { TournamentCoordinator, tournamentLobby } from './TournamentCoordinator';

it('omits a finished own table without exposing another table that is still running', () => {
  const state = PantheonTournamentState.initialize({
    eventId: 12,
    isTournament: true,
    phase: 'running',
    tables: [
      PantheonTournamentTable.initialize({
        tableIndex: 1,
        playerIds: [1, 2, 3, 4],
        finished: true,
      }),
      PantheonTournamentTable.initialize({
        tableIndex: 2,
        playerIds: [5, 6, 7, 8],
        finished: false,
      }),
    ],
  });
  expect(tournamentLobby(state, 1)).toMatchObject({
    phase: 'running',
    tableIndex: 0,
    players: [],
  });
  expect(tournamentLobby(state, 5).players.map((p) => p.id)).toEqual([5, 6, 7, 8]);
  expect(tournamentLobby(state, 99).players).toEqual([]);
  expect(tournamentLobby(PantheonTournamentState.initialize(), 1).tableIndex).toBe(0);
});

it('publishes only the receiving player table and reserves every human before launching all tables', async () => {
  const redis = new RedisClientMock();
  const state = PantheonTournamentState.initialize({
    eventId: 12,
    isTournament: true,
    seatingId: 'seating-one',
    phase: 'seated',
    tables: [
      {
        sessionId: 11,
        tableIndex: 1,
        matchId: 'match-one',
        playerIds: [1, 2, 3, 4],
        botPlayerIds: [4],
      },
      {
        sessionId: 12,
        tableIndex: 2,
        matchId: 'match-two',
        playerIds: [5, 6, 7, 8],
        botPlayerIds: [],
      },
    ],
  });
  for (const id of [1, 2, 3, 5, 6, 7, 8]) await redis.hSet(playerInLobby(), String(id), 12);
  const updates: LobbyEventsEgressType[] = [];
  await redis.subscribe<LobbyEventsEgressType>(lobbyEventsEgress(), (message) =>
    updates.push(message)
  );
  const advance = vi.fn(async (payload) => ({
    ...state,
    phase: 'running',
    dispatchOwner: payload.ownerId,
  }));
  const launch = vi.fn(async () => {
    for (const id of [1, 2, 3, 5, 6, 7, 8])
      expect(await redis.get(playerInGame(id))).toBe(id < 5 ? 'match-one' : 'match-two');
  });
  const coordinator = new TournamentCoordinator(
    redis,
    {
      config: vi.fn(),
      record: vi.fn(),
      listTournaments: async () => ({ tournaments: [state] }),
      advanceTournament: advance,
    },
    launch
  );
  await coordinator.tick();
  await coordinator.tick();
  expect(updates.filter((m) => m.type === 'egress_lobbyChat')).toHaveLength(1);
  const lobby = updates.find((m) => m.type === 'egress_tournamentLobby' && m.playerId === 1);
  expect(lobby).toMatchObject({
    state: { players: [{ id: 1 }, { id: 2 }, { id: 3 }, { id: 4, bot: true }] },
  });
  expect(tournamentLobby(state, 99).players).toEqual([]);
  state.phase = 'waiting';
  await redis.set(
    gameData('match-one'),
    JSON.stringify({
      currentRound: 5,
      honbaCount: 3,
      roundState: { hands: { 1: [0, 4] }, wall: [88] },
    })
  );
  await coordinator.tick();
  expect(advance).toHaveBeenCalledWith(
    expect.objectContaining({
      presentPlayerIds: [1, 2, 3, 5, 6, 7, 8],
      progress: [{ matchId: 'match-one', roundIndex: 6, honbaCount: 3 }],
    })
  );
  expect(launch).toHaveBeenCalledTimes(2);
  await coordinator.tick();
  expect(launch).toHaveBeenCalledTimes(2);
  await expect(redis.get(playerInGame(4))).rejects.toThrow();
});

it('stays idle until Mimir pushes a change, and stops polling after completion', async () => {
  vi.useFakeTimers();
  try {
    const redis = new RedisClientMock();
    const state = PantheonTournamentState.initialize({ eventId: 12, phase: 'seated' });
    const list = vi.fn(async () => ({ tournaments: [state] }));
    const advance = vi.fn(async () => state);
    const coordinator = new TournamentCoordinator(
      redis,
      {
        config: vi.fn(),
        record: vi.fn(),
        listTournaments: list,
        advanceTournament: advance,
      },
      vi.fn()
    );
    const stop = await coordinator.start();
    await vi.advanceTimersByTimeAsync(0);
    expect(list).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(list).toHaveBeenCalledTimes(1);
    state.phase = 'waiting';
    await redis.publish(tournamentChanges(), true);
    await vi.advanceTimersByTimeAsync(0);
    expect(list).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(2000);
    expect(list).toHaveBeenCalledTimes(2);
    expect(advance).toHaveBeenCalledTimes(2);
    state.phase = 'running';
    state.tables = [PantheonTournamentTable.initialize({ finished: true })];
    await redis.publish(tournamentChanges(), true);
    await vi.advanceTimersByTimeAsync(0);
    const completed = list.mock.calls.length;
    await vi.advanceTimersByTimeAsync(60_000);
    expect(list).toHaveBeenCalledTimes(completed);
    await stop();
    expect(await redis.publish(tournamentChanges(), true)).toBe(0);
    await vi.advanceTimersByTimeAsync(0);
    expect(vi.getTimerCount()).toBe(0);
  } finally {
    vi.useRealTimers();
  }
});

it('retries failed refreshes and refreshes after Redis reconnects', async () => {
  vi.useFakeTimers();
  const error = vi.spyOn(console, 'error').mockImplementation(() => {});
  try {
    const redis = new RedisClientMock();
    let reconnect!: () => void;
    const removeReconnect = vi.fn();
    Object.assign(redis, {
      onReconnect: (listener: () => void) => {
        reconnect = listener;
        return removeReconnect;
      },
    });
    const list = vi
      .fn()
      .mockRejectedValueOnce(new Error('Mimir offline'))
      .mockResolvedValue({ tournaments: [] });
    const coordinator = new TournamentCoordinator(
      redis,
      {
        config: vi.fn(),
        record: vi.fn(),
        listTournaments: list,
        advanceTournament: vi.fn(),
      },
      vi.fn()
    );
    const stop = await coordinator.start();
    await vi.advanceTimersByTimeAsync(0);
    expect(list).toHaveBeenCalledOnce();
    await vi.advanceTimersByTimeAsync(2000);
    expect(list).toHaveBeenCalledTimes(2);
    reconnect();
    await vi.advanceTimersByTimeAsync(0);
    expect(list).toHaveBeenCalledTimes(3);
    await stop();
    expect(removeReconnect).toHaveBeenCalledOnce();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(list).toHaveBeenCalledTimes(3);
  } finally {
    vi.useRealTimers();
    error.mockRestore();
  }
});

it('recovers unfinished tables without reserving or relaunching completed tables', async () => {
  const redis = new RedisClientMock();
  const state = PantheonTournamentState.initialize({
    eventId: 12,
    phase: 'running',
    seatingId: 'seating-recovery',
    tables: [
      PantheonTournamentTable.initialize({
        matchId: 'done',
        playerIds: [1, 2, 3, 4],
        finished: true,
      }),
      PantheonTournamentTable.initialize({ matchId: 'live', playerIds: [5, 6, 7, 8] }),
    ],
  });
  await redis.set(playerInGame(1), 'another-game');
  const advance = vi.fn(async (payload) => ({ ...state, dispatchOwner: payload.ownerId }));
  const launch = vi.fn(async () => {});
  const coordinator = new TournamentCoordinator(
    redis,
    {
      config: vi.fn(),
      record: vi.fn(),
      listTournaments: async () => ({ tournaments: [state] }),
      advanceTournament: advance,
    },
    launch
  );
  await coordinator.tick();
  expect(launch).toHaveBeenCalledOnce();
  expect(launch).toHaveBeenCalledWith(12, expect.objectContaining({ matchId: 'live' }));
  expect(await redis.get(playerInGame(1))).toBe('another-game');
  state.tables[1].finished = true;
  await coordinator.tick();
  expect(advance).toHaveBeenCalledOnce();
  expect(launch).toHaveBeenCalledOnce();
});

it('retains a notification received while another refresh is still running', async () => {
  let release!: (response: { tournaments: never[] }) => void;
  const list = vi
    .fn()
    .mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          release = resolve;
        })
    )
    .mockResolvedValue({ tournaments: [] });
  const coordinator = new TournamentCoordinator(
    new RedisClientMock(),
    {
      config: vi.fn(),
      record: vi.fn(),
      listTournaments: list,
      advanceTournament: vi.fn(),
    },
    vi.fn()
  );
  const first = coordinator.tick();
  await coordinator.tick();
  release({ tournaments: [] });
  await first;
  expect(list).toHaveBeenCalledTimes(2);
});
