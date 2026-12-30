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
import { LiveMatch } from './LiveMatch';
import { BotMatch } from '../../mocked_worker/BotMatch';
import { RedisClientMock } from '../../util/RedisClient';
import { liveGameEgress, type LiveMatchUpdate } from '../../util/redisSchema';
import { ReplayRecorder } from '../../services/replay/ReplayRecorder';
import { guestIdBoundary } from '../../../../Common/guests';
import { parseBotPool, poolBotLease } from '../../players/botPool';
import { RustBotWorker } from '../../players/RustBotWorker';

// These lifecycle tests jump straight to game end without playing any hands.
beforeEach(() => {
  vi.spyOn(ReplayRecorder.prototype, 'complete').mockImplementation((matchId, state) => ({
    version: 1,
    id: matchId,
    redDora: true,
    tonpuusen: false,
    rounds: [],
    players: state.players.map((id) => ({ id, name: 'NoName' })),
    scores: state.players.map((id) => state.scores[id]),
    finishedAt: new Date().toISOString(),
  }));
});
afterEach(() => vi.restoreAllMocks());

const changes = [1, 2, 3, 4].map((personId, index) => ({
  personId,
  before: 0,
  after: [55, 7, 0, 0][index],
  rankBefore: 'NOVICE' as const,
  rankAfter: 'NOVICE' as const,
  place: index + 1,
  coinsBefore: 3000,
  coinsAfter: [5500, 3100, 2250, 1650][index],
}));

it.each([
  { completed: true, guest: false },
  { completed: false, guest: false },
  { completed: true, guest: true },
])(
  'records only completed registered AI practice in history ($completed, $guest)',
  async ({ completed, guest }) => {
    const human = guest ? guestIdBoundary - 1 : 1;
    const record = vi.fn().mockResolvedValue([]),
      archive = vi.fn().mockResolvedValue(undefined);
    const match = new BotMatch(
      new RedisClientMock(),
      'practice-history',
      { human, players: [human, -1, -2, -3], lobbyId: 0 },
      { onRankedCompleted: record, onReplayCompleted: archive }
    );
    try {
      await match.connect();
      if (completed) match.engine.state.currentRound = 12;
      await match.receive({
        type: completed ? 'ready' : 'connected',
        player: human,
        connectionId: 'human',
      });
      expect(record).toHaveBeenCalledTimes(completed && !guest ? 1 : 0);
      if (completed && !guest)
        expect(record.mock.calls[0][0]).toMatchObject({
          matchId: match.gameId,
          practice: true,
          players: expect.any(Array),
        });
      if (completed) expect(archive).toHaveBeenCalledOnce();
    } finally {
      await match.close();
    }
  }
);

it.each([{ players: [1, 2, 3, 4] }, { players: [1, -1, -2, -3] }])(
  'submits friendly game history with an explicit unranked flag and no award changes ($players)',
  async ({ players }) => {
    const redis = new RedisClientMock(),
      record = vi.fn().mockResolvedValue([]);
    const match = new LiveMatch(
      redis,
      'friendly-result',
      { players, lobbyId: 0, friendly: true, botPlayers: players.filter((id) => id < 0) },
      {
        onRankedCompleted: record,
        bots: players.filter((id) => id < 0).map((id) => new RustBotWorker(id)),
      }
    );
    try {
      await match.connect();
      match.engine.state.currentRound = 12;
      for (const player of players)
        await match.receive({ type: 'ready', player, connectionId: String(player) });
      expect(record).toHaveBeenCalledTimes(1);
      expect(record.mock.calls[0][0]).toMatchObject({
        matchId: match.gameId,
        friendly: true,
        game: expect.any(String),
        players: expect.any(Array),
      });
    } finally {
      await match.close();
    }
  }
);

it('records a completed pool game, forwards virtual profiles on reconnect, and releases leased bots', async () => {
  const redis = new RedisClientMock();
  const bots = parseBotPool({
    enabled: true,
    bots: [1, 2, 3].map((index) => ({
      id: -1000 - index,
      name: 'Pool ' + index,
      characterId: 'female7',
      rank: 'ADVANCED',
      policy: { lookahead: 1 },
      responseDelayMs: { min: 500, max: 1000 },
    })),
  }).bots;
  const players = [1, ...bots.map((bot) => bot.id)];
  const awards = changes.map((change, index) => ({ ...change, personId: players[index] }));
  const record = vi.fn().mockResolvedValue(awards);
  const match = new LiveMatch(
    redis,
    'pool-ranked-finish',
    { players, lobbyId: 0, botPlayers: bots.map((bot) => bot.id), poolBots: bots },
    {
      bots: bots.map((bot) => new RustBotWorker(bot.id, bot.policy, bot.responseDelayMs)),
      onRankedCompleted: record,
    }
  );
  const updates: LiveMatchUpdate[] = [];
  await redis.subscribe<LiveMatchUpdate>(liveGameEgress(match.gameId), (update) => {
    updates.push(update);
  });
  try {
    for (const bot of bots) await redis.set(poolBotLease(bot.id), match.gameId);
    await match.connect();
    await match.receive({ type: 'connected', player: 1, connectionId: 'human' });
    const snapshot = updates.find((update) => update.type === 'snapshot');
    expect(snapshot?.type === 'snapshot' && snapshot.snapshot.poolBots).toEqual(
      bots.map(({ id, name, characterId, rank, rating, coins }) => ({
        id,
        name,
        characterId,
        rank,
        rating,
        coins,
      }))
    );
    match.engine.state.currentRound = 12;
    match.engine.state.scores = Object.fromEntries(
      players.map((id, index) => [id, [45000, 30000, 15000, 10000][index]])
    );
    await match.receive({ type: 'ready', player: 1, connectionId: 'human' });
    expect(record).toHaveBeenCalledOnce();
    expect(record.mock.calls[0][0].players).toEqual(
      players.map((personId, index) => ({
        personId,
        startingScore: 25000,
        finalScore: [45000, 30000, 15000, 10000][index],
        ...(index
          ? {
              bot: {
                rank: bots[index - 1].rank,
                rating: bots[index - 1].rating,
                coins: bots[index - 1].coins,
              },
            }
          : {}),
      }))
    );
    expect(updates.at(-1)).toMatchObject({ type: 'ended', result: { ratingChanges: awards } });
    for (const bot of bots) expect(await redis.get(poolBotLease(bot.id), '')).toBe('');
  } finally {
    await match.close();
  }
});

it.each([0, 12])(
  'records only completed four-human common-lobby sessions (lobby %i)',
  async (lobbyId) => {
    const redis = new RedisClientMock();
    const record = vi.fn().mockResolvedValue(changes);
    const match = new LiveMatch(
      redis,
      'ranked-finish',
      { players: [1, 2, 3, 4], lobbyId },
      { onRankedCompleted: record }
    );
    const updates: LiveMatchUpdate[] = [];
    await redis.subscribe<LiveMatchUpdate>(liveGameEgress(match.gameId), (update) => {
      updates.push(update);
    });
    await match.connect();
    match.engine.state.currentRound = 12;
    match.engine.state.scores = { 1: 65000, 2: 27000, 3: 10000, 4: -2000 };
    for (const player of [1, 2, 3, 4])
      await match.receive({ type: 'ready', player, connectionId: String(player) });
    expect(record).toHaveBeenCalledTimes(lobbyId === 0 ? 1 : 0);
    if (lobbyId === 0) {
      expect(record.mock.calls[0][0]).toEqual({
        matchId: match.gameId,
        lobbyId: 0,
        game: expect.any(String),
        players: [1, 2, 3, 4].map((personId) => ({
          personId,
          startingScore: 25000,
          finalScore: match.engine.state.scores[personId],
        })),
      });
      expect(updates.at(-1)).toMatchObject({ type: 'ended', result: { ratingChanges: changes } });
    } else
      expect(updates.at(-1)).toMatchObject({ type: 'ended', result: { players: [1, 2, 3, 4] } });
    await match.close();
  }
);

it('does not rate interrupted games or AI participants', async () => {
  for (const players of [
    [1, 2, 3, 4],
    [1, -1, -2, -3],
  ]) {
    const record = vi.fn();
    const match = new LiveMatch(
      new RedisClientMock(),
      'not-ranked',
      { players, lobbyId: 0 },
      { onRankedCompleted: record }
    );
    await match.connect();
    if (players[1] < 0) {
      match.engine.state.currentRound = 12;
      for (const player of players)
        await match.receive({ type: 'ready', player, connectionId: String(player) });
    }
    await match.close();
    expect(record).not.toHaveBeenCalled();
  }
});

it.each([false, true])(
  'settles registered players in mixed guest games, while all-guest games have no persistent ratings (%s)',
  async (allGuests) => {
    const players = allGuests
      ? [1, 2, 3, 4].map((seat) => guestIdBoundary - seat)
      : [1, 2, 3, guestIdBoundary - 1];
    const record = vi.fn().mockResolvedValue(allGuests ? [] : changes.slice(0, 3));
    const match = new LiveMatch(
      new RedisClientMock(),
      'mixed-finish',
      { players, lobbyId: 0 },
      { onRankedCompleted: record }
    );
    try {
      await match.connect();
      match.engine.state.currentRound = 12;
      for (const player of players)
        await match.receive({ type: 'ready', player, connectionId: String(player) });
      expect(record).toHaveBeenCalledTimes(allGuests ? 0 : 1);
      if (!allGuests)
        expect(
          record.mock.calls[0][0].players.map((player: { personId: number }) => player.personId)
        ).toEqual(players);
    } finally {
      await match.close();
    }
  }
);

it('retries failed persistence before publishing the final result, using the same session identity', async () => {
  vi.useFakeTimers();
  const error = vi.spyOn(console, 'error').mockImplementation(() => {});
  try {
    const record = vi
      .fn()
      .mockRejectedValueOnce(new Error('Frey unavailable'))
      .mockResolvedValue(changes);
    const redis = new RedisClientMock();
    const match = new LiveMatch(
      redis,
      'retry-ranked',
      { players: [1, 2, 3, 4], lobbyId: 0 },
      { onRankedCompleted: record }
    );
    const updates: LiveMatchUpdate[] = [];
    await redis.subscribe<LiveMatchUpdate>(liveGameEgress(match.gameId), (update) => {
      updates.push(update);
    });
    await match.connect();
    match.engine.state.currentRound = 12;
    for (const player of [1, 2, 3, 4])
      await match.receive({ type: 'ready', player, connectionId: String(player) });
    expect(updates.some((update) => update.type === 'ended')).toBe(false);
    await vi.advanceTimersByTimeAsync(5000);
    expect(record).toHaveBeenCalledTimes(2);
    expect(record.mock.calls[0][0]).toEqual(record.mock.calls[1][0]);
    expect(updates.at(-1)).toMatchObject({ type: 'ended', result: { ratingChanges: changes } });
  } finally {
    error.mockRestore();
    vi.useRealTimers();
  }
});
