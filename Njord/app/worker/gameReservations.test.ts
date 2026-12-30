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
import { GameWorker } from './GameWorker';
import { RedisClientMock } from '../util/RedisClient';
import { factory } from './GameManager/testFactory';
import { makeNewState } from './CurrentState';
import { rulesets } from '../rulesets/Rulesets';
import { parseBotPool, type PoolBot } from '../players/botPool';
import { playerInGame, liveGameInfo, gameData, type LiveMatchInfo } from '../util/redisSchema';
import { gameLaunchLease, playerGame, releaseGame } from '../util/liveGames';

class Worker extends GameWorker {
  start(id: string, players: number[], bots: PoolBot[]) {
    return this._startNewGame(0, players, undefined, { id, bots });
  }
  enqueue(id: number) {
    return this._matchmakingHandler(id, 0, 'add');
  }
}
const bots = () =>
  parseBotPool({
    enabled: true,
    bots: [1, 2, 3].map((i) => ({
      id: -1000 - i,
      name: 'Bot ' + i,
      characterId: 'female1',
      rank: 'NOVICE',
    })),
  }).bots;

it('starts a new pool game even when reused bot profiles have leaked indices from older games', async () => {
  const redis = new RedisClientMock();
  const worker = new Worker(redis, factory({}));
  const profiles = bots();
  for (const bot of profiles) await redis.set(playerInGame(bot.id), 'old-finished-game');
  const connect = vi.fn(async () => {
    expect(await playerGame(redis, 1)).toBe('new-game');
    expect(await redis.get(liveGameInfo('new-game'))).toMatchObject({
      players: [1, ...profiles.map((b) => b.id)],
    });
  });
  vi.spyOn(worker as any, '_createLiveMatch').mockReturnValue({
    engine: { state: makeNewState([1, ...profiles.map((b) => b.id)], rulesets.get('Tenhou')!) },
    connect,
    close: vi.fn().mockResolvedValue(undefined),
  });
  await worker.start('new-game', [1, ...profiles.map((b) => b.id)], profiles);
  expect(connect).toHaveBeenCalledOnce();
  expect(await redis.get(playerInGame(1))).toBe('new-game');
  for (const bot of profiles)
    expect(await redis.get(playerInGame(bot.id))).toBe('old-finished-game');
  expect(await redis.get(gameLaunchLease('new-game'), null)).toBeNull();
});

it('rolls back all owned records after a failed launch, even when the owner close hook does nothing', async () => {
  const redis = new RedisClientMock();
  const worker = new Worker(redis, factory({}));
  const profiles = bots();
  const connect = vi
    .fn()
    .mockRejectedValueOnce(new Error('Failed to subscribe'))
    .mockResolvedValue(undefined);
  vi.spyOn(worker as any, '_createLiveMatch').mockReturnValue({
    engine: { state: makeNewState([1, ...profiles.map((b) => b.id)], rulesets.get('Tenhou')!) },
    connect,
    close: vi.fn().mockResolvedValue(undefined),
  });
  await expect(worker.start('retry', [1, ...profiles.map((b) => b.id)], profiles)).rejects.toThrow(
    'Failed to subscribe'
  );
  for (const key of [
    playerInGame(1),
    liveGameInfo('retry'),
    gameData('retry'),
    gameLaunchLease('retry'),
  ])
    expect(await redis.get(key, null)).toBeNull();
  await worker.start('retry', [1, ...profiles.map((b) => b.id)], profiles);
  expect(connect).toHaveBeenCalledTimes(2);
});

it('does not resurrect reservations when a newly created game closes before matchmaking publishes readiness', async () => {
  const redis = new RedisClientMock();
  const worker = new Worker(redis, factory({}));
  vi.spyOn(worker as any, '_createLiveMatch').mockImplementation((id, info) => ({
    engine: { state: makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!) },
    connect: async () => releaseGame(redis, id as string, info as LiveMatchInfo),
    close: vi.fn().mockResolvedValue(undefined),
  }));
  for (const id of [1, 2, 3, 4]) await worker.enqueue(id);
  for (const id of [1, 2, 3, 4]) expect(await redis.get(playerInGame(id), null)).toBeNull();
});
