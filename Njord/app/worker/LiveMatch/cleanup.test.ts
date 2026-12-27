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
import { RedisClientMock } from '../../util/RedisClient';
import { BasicBotWorker } from '../../mocked_worker/BasicBotWorker';
import {
  gameData,
  liveGameInfo,
  liveGameEgress,
  playerInGame,
  type LiveMatchUpdate,
} from '../../util/redisSchema';
import { parseBotPool, poolBotLease } from '../../players/botPool';

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

async function fixture() {
  const redis = new RedisClientMock();
  const profiles = parseBotPool({
    enabled: true,
    bots: [1, 2, 3].map((i) => ({
      id: -1000 - i,
      name: 'Bot ' + i,
      characterId: 'female1',
      rank: 'NOVICE',
    })),
  }).bots;
  const match = new LiveMatch(
    redis,
    'cleanup',
    {
      players: [1, ...profiles.map((b) => b.id)],
      botPlayers: profiles.map((b) => b.id),
      poolBots: profiles,
      lobbyId: 0,
    },
    { bots: profiles.map((b) => new BasicBotWorker(b.id)) }
  );
  for (const id of match.info.players) await redis.set(playerInGame(id), match.gameId);
  for (const bot of profiles) await redis.set(poolBotLease(bot.id), match.gameId);
  await redis.set(liveGameInfo(match.gameId), match.info);
  await redis.set(gameData(match.gameId), 'saved-state');
  await match.connect();
  return { redis, match, profiles };
}

it('clears humans, legacy bot indices, bot leases and saved state before announcing an ended game', async () => {
  const { redis, match, profiles } = await fixture();
  const checks: Promise<void>[] = [];
  await redis.subscribe<LiveMatchUpdate>(liveGameEgress(match.gameId), (update) => {
    if (update.type === 'ended')
      checks.push(
        (async () => {
          for (const player of match.info.players)
            expect(await redis.get(playerInGame(player), null)).toBeNull();
          for (const bot of profiles)
            expect(await redis.get(poolBotLease(bot.id), null)).toBeNull();
          expect(await redis.get(gameData(match.gameId), null)).toBeNull();
          expect(await redis.get(liveGameInfo(match.gameId), null)).toBeNull();
        })()
      );
  });
  await match.close();
  expect(checks).toHaveLength(1);
  await Promise.all(checks);
  await match.close();
  expect(checks).toHaveLength(1);
});

it.each(['notification', 'state deletion', 'reservation deletion'])(
  'retries failed %s without deleting a successor reservation',
  async (failure) => {
    const { redis, match } = await fixture();
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const updates: LiveMatchUpdate[] = [];
    await redis.subscribe<LiveMatchUpdate>(liveGameEgress(match.gameId), (update) =>
      updates.push(update)
    );
    if (failure === 'notification')
      vi.spyOn(redis, 'publish').mockRejectedValueOnce(new Error('Redis unavailable'));
    else if (failure === 'state deletion') {
      const original = redis.compareAndSet.bind(redis);
      let failed = false;
      vi.spyOn(redis, 'compareAndSet').mockImplementation(async (changes) => {
        if (!failed && changes.some((change) => change.key === gameData(match.gameId))) {
          failed = true;
          throw new Error('Redis unavailable');
        }
        return original(changes);
      });
    } else vi.spyOn(redis, 'compareAndSet').mockRejectedValueOnce(new Error('Redis unavailable'));
    await match.close();
    expect(errors).toHaveBeenCalledOnce();
    await redis.set(playerInGame(1), 'successor');
    await vi.advanceTimersByTimeAsync(5000);
    expect(await redis.get(playerInGame(1))).toBe('successor');
    expect(await redis.get(liveGameInfo(match.gameId), null)).toBeNull();
    expect(await redis.get(gameData(match.gameId), null)).toBeNull();
    expect(updates.filter((update) => update.type === 'ended')).toHaveLength(1);
    await match.close();
  }
);

it('releases an explicit challenge forfeit immediately while its durable reward delivery is pending', async () => {
  const redis = new RedisClientMock();
  let resolve!: (value: {
    id: string;
    characterId: string;
    won: boolean;
    awardedGems: number;
  }) => void;
  const settle = vi.fn(
    () =>
      new Promise<{ id: string; characterId: string; won: boolean; awardedGems: number }>(
        (done) => {
          resolve = done;
        }
      )
  );
  const match = new LiveMatch(
    redis,
    'forfeit',
    {
      players: [1, -1, -2, -3],
      human: 1,
      lobbyId: 0,
      characterChallenge: { id: 'challenge', characterId: 'female7', targetPlayer: -1 },
    },
    { bots: [-1, -2, -3].map((id) => new BasicBotWorker(id)), onChallengeCompleted: settle }
  );
  await redis.set(playerInGame(1), match.gameId);
  await redis.set(liveGameInfo(match.gameId), match.info);
  await match.connect();
  await match.receive({ type: 'connected', player: 1, connectionId: 'human' });
  const closing = match.receive({ type: 'leaveChallenge', player: 1 });
  await vi.waitFor(() => expect(settle).toHaveBeenCalledOnce());
  expect(await redis.get(playerInGame(1), null)).toBeNull();
  await redis.set(playerInGame(1), 'next-game');
  resolve({ id: 'challenge', characterId: 'female7', won: false, awardedGems: 5 });
  await closing;
  expect(await redis.get(playerInGame(1))).toBe('next-game');
  expect(await redis.get(liveGameInfo(match.gameId), null)).toBeNull();
});

it('does not publish an ended event or erase state for a new owner reusing the same match ID', async () => {
  const { redis, match } = await fixture();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.spyOn(redis, 'compareAndSet').mockRejectedValueOnce(new Error('Redis unavailable'));
  const updates: LiveMatchUpdate[] = [];
  await redis.subscribe<LiveMatchUpdate>(liveGameEgress(match.gameId), (update) =>
    updates.push(update)
  );
  await match.close();
  const successor = { ...match.info, ownerToken: 'new-owner' };
  await redis.set(liveGameInfo(match.gameId), successor);
  await redis.set(gameData(match.gameId), 'successor-state');
  await redis.set(playerInGame(1), match.gameId);
  await vi.advanceTimersByTimeAsync(5000);
  expect(await redis.get(liveGameInfo(match.gameId))).toEqual(successor);
  expect(await redis.get(gameData(match.gameId))).toBe('successor-state');
  expect(await redis.get(playerInGame(1))).toBe(match.gameId);
  expect(updates.filter((update) => update.type === 'ended')).toHaveLength(0);
});
