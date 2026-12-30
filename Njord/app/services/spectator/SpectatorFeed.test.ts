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
import { SpectatorFeed, SpectatorReader, spectatorGames } from './SpectatorFeed';
import { RedisClientMock } from '../../util/RedisClient';
import { applySpectatorEntry, type SpectatorTable } from '../../../../Common/spectator';

const id = '00000000-0000-4000-8000-000000000001';
const players = [1, 2, 3, 4].map((personId) => ({ id: personId, name: `Player ${personId}` }));
function table(): SpectatorTable {
  return {
    round: 0,
    honba: 0,
    redDora: true,
    tonpuusen: true,
    frame: {
      hands: [
        [0, 1],
        [4, 5],
        [8, 9],
        [12, 13],
      ],
      discards: [[], [], [], []],
      melds: [[], [], [], []],
      riichi: [],
      scores: [25000, 25000, 25000, 25000],
      riichiSticks: 0,
      indicators: [16],
      remaining: 70,
      turn: 0,
      obtained: [[], [], [], []],
    },
  };
}
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(100_000);
});
afterEach(() => {
  vi.useRealTimers();
});

it('returns only a countdown before release, then a snapshot at the delayed position', async () => {
  const redis = new RedisClientMock();
  const feed = new SpectatorFeed(redis, id, 42, players, 5);
  const reader = new SpectatorReader(redis);
  await feed.open();
  await feed.append(table());
  const waiting = await reader.join(id);
  expect(waiting).toEqual({
    status: 'waiting',
    game: {
      matchId: id,
      lobbyId: 42,
      players,
      delaySeconds: 5,
      readyAt: 105_000,
      round: 0,
      honba: 0,
    },
    serverNow: 100_000,
  });
  expect(JSON.stringify(waiting)).not.toContain('hands');
  expect(await reader.list(0)).toEqual([]);
  expect(await reader.list(42)).toHaveLength(1);
  vi.setSystemTime(104_999);
  expect((await reader.join(id)).status).toBe('waiting');
  vi.setSystemTime(105_000);
  const joined = await reader.join(id);
  expect(joined.status).toBe('watching');
  if (joined.status !== 'watching') throw new Error('Expected released snapshot');
  expect(joined.entry.state).toEqual(table());
});

it('lists current progress without reading concealed snapshots and writes it only when progress changes', async () => {
  const redis = new RedisClientMock(),
    feed = new SpectatorFeed(redis, id, 0, players, 5),
    reader = new SpectatorReader(redis);
  const read = vi.spyOn(redis, 'timelineRead'),
    write = vi.spyOn(redis, 'hSet');
  await feed.open();
  expect((await reader.list(0))[0]).not.toHaveProperty('round');
  await feed.append(table());
  expect((await reader.list(0))[0]).toMatchObject({ round: 0, honba: 0 });
  write.mockClear();
  vi.setSystemTime(101_000);
  const state = table();
  state.frame.hands[0].push(2);
  await feed.append(state);
  expect(write).not.toHaveBeenCalled();
  state.round = 4;
  state.honba = 2;
  await feed.append(state);
  expect(write).toHaveBeenCalledTimes(1);
  expect((await reader.list(0))[0]).toMatchObject({ round: 4, honba: 2 });
  const result: SpectatorTable = {
    ...state,
    round: 5,
    honba: 0,
    roundResult: {
      type: 'egress_endOfRoundConfirmation',
      status: { type: 'abortiveDraw', roundIndex: 4, honbaCount: 2, riichi: [] },
      indicators: [16],
      settlement: { scores: {}, riichiPool: { before: 0, after: 0 } },
    },
  };
  await feed.append(result);
  expect(write).toHaveBeenCalledTimes(1);
  await feed.append({ ...state, round: 8, honba: 0, ended: true });
  const games = await reader.list(0);
  expect(games[0]).toMatchObject({ round: 4, honba: 2 });
  expect(JSON.stringify(games)).not.toContain('hands');
  expect(read).not.toHaveBeenCalled();
});
it('keeps progress absent for metadata from older owners', async () => {
  const redis = new RedisClientMock();
  await redis.hSet(spectatorGames, id, {
    matchId: id,
    lobbyId: 0,
    players,
    delaySeconds: 5,
    updatedAt: Date.now(),
  });
  expect((await new SpectatorReader(redis).list(0))[0]).not.toHaveProperty('round');
});

it('orders equal-timestamp updates and reconnects without exposing newer state', async () => {
  const redis = new RedisClientMock();
  const feed = new SpectatorFeed(redis, id, 0, players, 5);
  const reader = new SpectatorReader(redis);
  const state = table();
  await feed.open();
  await feed.append(state);
  vi.setSystemTime(101_000);
  state.frame.hands[0].push(2);
  state.frame.drawn = { seat: 0, tile: 2 };
  await feed.append(state);
  state.frame.hands[0].pop();
  state.frame.drawn = undefined;
  state.frame.discards[0].push(2);
  await feed.append(state);
  vi.setSystemTime(105_000);
  const first = await reader.join(id);
  if (first.status !== 'watching') throw new Error('Expected released snapshot');
  expect(first.entry.state?.frame.discards[0]).toEqual([]);
  expect(await reader.entries(id, first.entry.at, first.entry.sequence, 5)).toEqual([]);
  vi.setSystemTime(106_000);
  const entries = await reader.entries(id, first.entry.at, first.entry.sequence, 5);
  expect(entries.map((entry) => entry.sequence)).toEqual([2, 3]);
  let released = first.entry.state!;
  for (const entry of entries) released = applySpectatorEntry(released, entry);
  expect(released.frame.hands).toEqual(state.frame.hands);
  expect(released.frame.drawn).toBeUndefined();
  expect(released.frame.discards).toEqual(state.frame.discards);
  const rejoined = await reader.join(id);
  if (rejoined.status !== 'watching') throw new Error('Expected released snapshot');
  expect(rejoined.entry.state).toEqual(released);
  expect(rejoined.entry.sequence).toBe(3);
});

it('keeps a finished game listed until delayed results arrive, while existing viewers drain the tail', async () => {
  const redis = new RedisClientMock();
  const feed = new SpectatorFeed(redis, id, 0, players, 5);
  const reader = new SpectatorReader(redis);
  await feed.open();
  await feed.append(table());
  expect((await reader.lobby(0)).playingTables).toBe(1);
  expect((await reader.lobby(42)).playingTables).toBe(0);
  vi.setSystemTime(101_000);
  await feed.append({
    ...table(),
    ended: true,
    result: { players: [1, 2, 3, 4], scores: { 1: 40000, 2: 20000, 3: 20000, 4: 20000 } },
  });
  vi.setSystemTime(105_999);
  expect(await reader.list(0)).toHaveLength(1);
  expect((await reader.lobby(0)).playingTables).toBe(0);
  expect(JSON.stringify(await reader.join(id))).not.toContain('40000');
  vi.setSystemTime(106_000);
  expect(await reader.list(0)).toEqual([]);
  expect(await reader.join(id)).toEqual({ status: 'ended', lobbyId: 0 });
  const [end] = await reader.entries(id, 100_000, 1, 5);
  expect(end.state?.result?.scores[1]).toBe(40000);
});

it('bounds retained history while preserving a checkpoint for late joins', async () => {
  const redis = new RedisClientMock();
  const feed = new SpectatorFeed(redis, id, 0, players, 5);
  const reader = new SpectatorReader(redis);
  await feed.open();
  for (let step = 0; step < 30; step++) {
    vi.setSystemTime(100_000 + step * 15_000);
    await feed.append({ ...table(), honba: step });
  }
  const joined = await reader.join(id);
  if (joined.status !== 'watching') throw new Error('Expected released checkpoint');
  expect(joined.entry.state?.honba).toBe(28);
  expect((await reader.entries(id, 0, 0, 5)).length).toBeLessThan(5);
});

it('treats a join whose Redis reads cross the final release boundary as an ended URL', async () => {
  const redis = new RedisClientMock();
  const feed = new SpectatorFeed(redis, id, 42, players, 5);
  await feed.open();
  await feed.append(table());
  vi.setSystemTime(101_000);
  await feed.cancel();
  vi.setSystemTime(105_999);
  const read = redis.timelineRead.bind(redis);
  vi.spyOn(redis, 'timelineRead').mockImplementation(async (...args) => {
    const values = await read(...args);
    vi.setSystemTime(106_000);
    return values;
  });
  expect(await new SpectatorReader(redis).join(id)).toEqual({ status: 'ended', lobbyId: 42 });
});

it('rejects invalid IDs and delays, and supports an explicitly zero delay', async () => {
  const redis = new RedisClientMock();
  for (const delay of [-1, 901, 0.1])
    expect(() => new SpectatorFeed(redis, id, 0, players, delay)).toThrow('delay');
  const reader = new SpectatorReader(redis);
  expect(await reader.join('../private')).toEqual({ status: 'unavailable' });
  const feed = new SpectatorFeed(redis, id, 0, players, 0);
  await feed.open();
  await feed.append(table());
  expect((await reader.join(id)).status).toBe('watching');
  await feed.cancel();
  expect((await reader.join(id)).status).toBe('ended');
});

it('captures event settings at the first deal and keeps them for every subsequent round', async () => {
  const redis = new RedisClientMock();
  let setting = 7;
  const load = vi.fn(async () => setting);
  const feed = new SpectatorFeed(redis, id, 42, players, 300, load);
  const reader = new SpectatorReader(redis);
  await feed.open();
  expect(load).not.toHaveBeenCalled();
  expect((await reader.list(42))[0].delaySeconds).toBe(300);
  await feed.append(table());
  expect((await reader.list(42))[0]).toMatchObject({ delaySeconds: 7, readyAt: 107_000 });
  setting = 0;
  vi.setSystemTime(101_000);
  await feed.append({ ...table(), round: 1 });
  expect(load).toHaveBeenCalledTimes(1);
  expect(feed.delaySeconds).toBe(7);
  vi.setSystemTime(107_999);
  const joined = await reader.join(id);
  if (joined.status !== 'watching') throw new Error('Expected released snapshot');
  expect(joined.entry.state?.round).toBe(0);
  vi.setSystemTime(108_000);
  expect(await reader.entries(id, joined.entry.at, joined.entry.sequence, 7)).toHaveLength(1);
});

it('keeps friendly and regular games visible together with an explicit public friendly marker', async () => {
  const redis = new RedisClientMock();
  const friendlyId = '00000000-0000-4000-8000-000000000002';
  const feeds = [
    new SpectatorFeed(redis, id, 0, players, 5),
    new SpectatorFeed(redis, friendlyId, 0, players, 5, undefined, true),
  ];
  for (const feed of feeds) {
    await feed.open();
    await feed.append(table());
  }
  const lobby = await new SpectatorReader(redis).lobby(0);
  expect(lobby.playingTables).toBe(2);
  expect(lobby.games).toHaveLength(2);
  expect(lobby.games.find((game) => game.matchId === friendlyId)).toMatchObject({
    friendly: true,
    round: 0,
    honba: 0,
  });
  expect(lobby.games.find((game) => game.matchId === id)).not.toHaveProperty('friendly');
});
