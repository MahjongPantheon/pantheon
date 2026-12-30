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
import { RedisClientMock } from './RedisClient';
import { gameData, liveGameInfo, playerInGame } from './redisSchema';
import { gameLaunchLease, playerGame, releaseGame } from './liveGames';
import { poolBotLease, parseBotPool } from '../players/botPool';

it('resolves a valid ongoing game without changing its reservation', async () => {
  const redis = new RedisClientMock();
  await redis.set(playerInGame(1), 'active');
  await redis.set(liveGameInfo('active'), { players: [1, 2, 3, 4], lobbyId: 0 });
  expect(await playerGame(redis, 1)).toBe('active');
  expect(await redis.get(playerInGame(1))).toBe('active');
});

it.each([
  null,
  { players: [2, 3, 4, 5], lobbyId: 0 },
  { players: [1, 2, 3, 4], botPlayers: [1], lobbyId: 0 },
])('removes an invalid reservation (%j)', async (info) => {
  const redis = new RedisClientMock();
  await redis.set(playerInGame(1), 'stale');
  if (info) await redis.set(liveGameInfo('stale'), info);
  expect(await playerGame(redis, 1)).toBeUndefined();
  expect(await redis.get(playerInGame(1), null)).toBeNull();
});

it('does not erase a reservation while profiles or a challenge claim are still loading', async () => {
  const redis = new RedisClientMock();
  await redis.set(playerInGame(1), 'starting');
  await redis.set(gameLaunchLease('starting'), 'launch-owner');
  expect(await playerGame(redis, 1)).toBe('starting');
  await redis.remove(gameLaunchLease('starting'));
  expect(await playerGame(redis, 1)).toBeUndefined();
});

it('rechecks a newer reservation if another worker replaces a stale one during cleanup', async () => {
  const redis = new RedisClientMock();
  await redis.set(playerInGame(1), 'stale');
  await redis.set(liveGameInfo('new'), { players: [1, 2, 3, 4], lobbyId: 0 });
  const original = redis.compareAndSet.bind(redis);
  vi.spyOn(redis, 'compareAndSet').mockImplementationOnce(async (changes) => {
    await redis.set(playerInGame(1), 'new');
    return original(changes);
  });
  expect(await playerGame(redis, 1)).toBe('new');
  expect(await redis.get(playerInGame(1))).toBe('new');
});

it('releases legacy bot indices and old data without touching successor games or bot leases', async () => {
  const redis = new RedisClientMock();
  const bots = parseBotPool({
    enabled: true,
    bots: [{ id: -1001, name: 'Bot', characterId: 'female1', rank: 'NOVICE' }],
  }).bots;
  const info = { players: [1, 2, -1001], botPlayers: [-1001], poolBots: bots, lobbyId: 0 };
  for (const id of info.players) await redis.set(playerInGame(id), 'old');
  await redis.set(playerInGame(2), 'new');
  await redis.set(poolBotLease(-1001), 'new-bot-game');
  await redis.set(gameData('old'), 'old-state');
  await redis.set(liveGameInfo('old'), info);
  await releaseGame(redis, 'old', info);
  expect(await redis.get(playerInGame(1), null)).toBeNull();
  expect(await redis.get(playerInGame(-1001), null)).toBeNull();
  expect(await redis.get(playerInGame(2))).toBe('new');
  expect(await redis.get(poolBotLease(-1001))).toBe('new-bot-game');
  expect(await redis.get(gameData('old'), null)).toBeNull();
  expect(await redis.get(liveGameInfo('old'), null)).toBeNull();
});

it('does not erase the same game ID when metadata is committed during stale-index recovery', async () => {
  const redis = new RedisClientMock();
  await redis.set(playerInGame(1), 'starting');
  const original = redis.compareAndSet.bind(redis);
  vi.spyOn(redis, 'compareAndSet').mockImplementationOnce(async (changes) => {
    await redis.set(liveGameInfo('starting'), { players: [1, 2, 3, 4], lobbyId: 0 });
    await redis.set(gameLaunchLease('starting'), 'launch');
    return original(changes);
  });
  expect(await playerGame(redis, 1)).toBe('starting');
  expect(await redis.get(playerInGame(1))).toBe('starting');
});

it('does not let delayed cleanup erase a relaunched tournament with the same match ID', async () => {
  const redis = new RedisClientMock();
  const old = { ownerToken: 'old-owner', players: [1, 2, 3, 4], lobbyId: 12 };
  const current = { ...old, ownerToken: 'new-owner' };
  await redis.set(liveGameInfo('table'), current);
  await redis.set(playerInGame(1), 'table');
  await redis.set(gameData('table'), 'new-table-state');
  expect(await releaseGame(redis, 'table', old)).toBe(false);
  expect(await redis.get(playerInGame(1))).toBe('table');
  expect(await redis.get(gameData('table'))).toBe('new-table-state');
  expect(await redis.get(liveGameInfo('table'))).toEqual(current);
});
