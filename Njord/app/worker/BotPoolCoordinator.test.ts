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

import { BotPoolCoordinator } from './BotPoolCoordinator';
import { RedisClientMock } from '../util/RedisClient';
import { parseBotPool, poolBotLease, poolWaitDeadlines, type PoolBot } from '../players/botPool';
import {
  matchmakingData,
  matchmakingLock,
  playerInGame,
  playerInLobby,
  lobbyEventsEgress,
  liveGameInfo,
  type LobbyEventsEgressType,
} from '../util/redisSchema';

import { gameLaunchLease } from '../util/liveGames';

const config = () =>
  parseBotPool({
    enabled: true,
    bots: Array.from({ length: 5 }, (_, i) => ({
      id: -1001 - i,
      name: 'Pool ' + i,
      characterId: 'female1',
      rank: 'ROOKIE',
    })),
  });

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(0);
});
afterEach(() => vi.useRealTimers());

async function setup() {
  const redis = new RedisClientMock();
  const start = vi
    .fn<(id: string, players: number[], bots: PoolBot[]) => Promise<void>>()
    .mockImplementation(async (id, players, bots) => {
      await redis.set(liveGameInfo(id), {
        lobbyId: 0,
        players,
        botPlayers: bots.map((bot) => bot.id),
        poolBots: bots,
      });
    });
  const pool = new BotPoolCoordinator(redis, config(), start, () => 0);
  const enqueue = async (id: number) => {
    await redis.hSet(playerInLobby(), String(id), 0);
    const queue = await redis.get<number[]>(matchmakingData(0), []);
    await redis.set(matchmakingData(0), [...queue, id]);
    await pool.queued(id);
  };
  return { redis, start, pool, enqueue };
}

it.each([1, 2, 3])(
  'fills only vacancies after the oldest of %i humans waits thirty seconds',
  async (count) => {
    const { redis, start, pool, enqueue } = await setup();
    await enqueue(1);
    vi.setSystemTime(20000);
    for (let id = 2; id <= count; id++) await enqueue(id);
    vi.setSystemTime(29999);
    await pool.tick();
    expect(start).not.toHaveBeenCalled();
    vi.setSystemTime(30000);
    await pool.tick();
    expect(start).toHaveBeenCalledOnce();
    const [matchId, players, bots] = start.mock.calls[0];
    expect(players).toHaveLength(4);
    expect(bots).toHaveLength(4 - count);
    expect(bots.every((bot) => bot.name === 'NoName' && bot.characterId === 'female1')).toBe(true);
    expect(bots.every((bot) => bot.rank === 'NOVICE' && bot.rating === 0)).toBe(true);
    for (let id = 1; id <= count; id++) {
      expect(players).toContain(id);
      expect(await redis.get(playerInGame(id))).toBe(matchId);
    }
    expect(await redis.get(matchmakingData(0))).toEqual([]);
    expect(await redis.get(matchmakingLock(0))).toBe(0);
  }
);

it('clears obsolete player indices when exclusively leasing pool profiles again', async () => {
  const { redis, pool, enqueue, start } = await setup();
  for (const bot of config().bots) await redis.set(playerInGame(bot.id), 'old-completed-game');
  await enqueue(1);
  vi.setSystemTime(30000);
  await pool.tick();
  expect(start).toHaveBeenCalledOnce();
  for (const bot of start.mock.calls[0][2])
    expect(await redis.get(playerInGame(bot.id), null)).toBeNull();
});

it('gives a fourth real player priority even after the timer expires', async () => {
  const { start, pool, enqueue } = await setup();
  for (const id of [1, 2, 3]) await enqueue(id);
  vi.setSystemTime(60000);
  await enqueue(4);
  await pool.tick();
  expect(start).not.toHaveBeenCalled();
});

it('waits for a real request that is still acquiring the queue lock', async () => {
  const { redis, start, pool, enqueue } = await setup();
  for (const id of [1, 2, 3]) await enqueue(id);
  vi.setSystemTime(30000);
  await redis.hSet(playerInLobby(), '4', 0);
  await pool.queued(4);
  await pool.tick();
  expect(start).not.toHaveBeenCalled();
  expect(await redis.get(matchmakingData(0))).toEqual([1, 2, 3]);
});

it('retains the original deadline across repeated requests and coordinator restarts', async () => {
  const { redis, start, pool, enqueue } = await setup();
  await enqueue(1);
  vi.setSystemTime(29000);
  await pool.queued(1);
  expect(await redis.hGet(poolWaitDeadlines, '1')).toBe(30000);
  const restarted = new BotPoolCoordinator(redis, config(), start, () => 0.9);
  vi.setSystemTime(30000);
  await restarted.tick();
  expect(start).toHaveBeenCalledOnce();
});

it('does not fill an empty queue, reuse occupied bots, or race another consumer', async () => {
  const { redis, start, pool, enqueue } = await setup();
  await pool.tick();
  expect(start).not.toHaveBeenCalled();
  await enqueue(1);
  vi.setSystemTime(30000);
  await Promise.all([pool.tick(), pool.tick()]);
  expect(start).toHaveBeenCalledOnce();
  await enqueue(2);
  vi.setSystemTime(60000);
  await pool.tick();
  expect(start).toHaveBeenCalledOnce();
  expect(await redis.get<number[]>(matchmakingData(0))).toEqual([2]);
});

it('ignores a participant who left the lobby and honors canceled waiting requests', async () => {
  const { redis, start, pool, enqueue } = await setup();
  await enqueue(1);
  await redis.hSet(playerInLobby(), '1', 9);
  vi.setSystemTime(30000);
  await pool.tick();
  expect(await redis.get(matchmakingData(0))).toEqual([]);
  expect(start).not.toHaveBeenCalled();
  await enqueue(2);
  await pool.removed(2);
  await redis.set(matchmakingData(0), []);
  vi.setSystemTime(90000);
  await pool.tick();
  expect(start).not.toHaveBeenCalled();
});

it('releases the queue lock before startup and rolls back failed startup reservations', async () => {
  const { redis, pool, enqueue } = await setup();
  const failed: number[] = [];
  await redis.subscribe<LobbyEventsEgressType>(lobbyEventsEgress(), (event) => {
    if (event.type === 'egress_matchmakingFailed') failed.push(event.playerId);
  });
  const start = vi.fn(async () => {
    expect(await redis.get(matchmakingLock(0))).toBe(0);
    throw new Error('startup failed');
  });
  const failing = new BotPoolCoordinator(redis, config(), start, () => 0);
  await enqueue(1);
  vi.setSystemTime(30000);
  await expect(failing.tick()).rejects.toThrow('startup failed');
  expect(await redis.get(playerInGame(1), '')).toBe('');
  for (const bot of config().bots) expect(await redis.get(poolBotLease(bot.id), '')).toBe('');
  expect(failed).toEqual([1]);
  await pool.tick();
});

it.each(['ongoing', 'starting', 'orphan'])(
  'recovers only orphaned profile leases, preserving %s sessions',
  async (state) => {
    const { redis, pool, enqueue, start } = await setup();
    for (const bot of config().bots) await redis.set(poolBotLease(bot.id), 'previous');
    if (state === 'ongoing')
      await redis.set(liveGameInfo('previous'), { players: [7, 8, 9, 10], lobbyId: 0 });
    if (state === 'starting') await redis.set(gameLaunchLease('previous'), 'launch');
    await enqueue(1);
    vi.setSystemTime(30000);
    await pool.tick();
    expect(start).toHaveBeenCalledTimes(state === 'orphan' ? 1 : 0);
  }
);
