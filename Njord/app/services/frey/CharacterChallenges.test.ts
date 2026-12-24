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
import { OnlineCharacterChallenge } from 'tsclients/proto/frey.pb';
import { CharacterChallenges } from './CharacterChallenges';
import { RedisClientMock } from '../../util/RedisClient';
import { playerInGame, liveGameInfo, gameData } from '../../util/redisSchema';

const { start, finish } = vi.hoisted(() => ({ start: vi.fn(), finish: vi.fn() }));
vi.mock('tsclients/proto/frey.pb', async (original) => ({
  ...(await original<object>()),
  StartOnlineCharacterChallenge: start,
  FinishOnlineCharacterChallenge: finish,
}));
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-08T12:00:00Z'));
  vi.clearAllMocks();
  start.mockResolvedValue(
    OnlineCharacterChallenge.initialize({
      id: 'offer',
      characterId: 'female7',
      status: 'PLAYING',
    })
  );
  finish.mockResolvedValue(
    OnlineCharacterChallenge.initialize({
      id: 'offer',
      characterId: 'female7',
      status: 'LOST',
      awardedGems: 5,
    })
  );
});
afterEach(() => vi.useRealTimers());
const payload = {
  personId: 42,
  challengeId: 'offer',
  matchId: 'match',
  playerScore: 30000,
  targetScore: 25000,
  forfeited: false,
};
async function memory() {
  const redis = new RedisClientMock();
  // The mock rejects absent hashes; real Redis returns an empty object.
  for (const key of ['njord:completed_character_challenges', 'njord:active_character_challenges']) {
    await redis.hSet(key, 'seed', true);
    await redis.hDel(key, 'seed');
  }
  return redis;
}

it('retains the exact completed result across a failed delivery and clears it after acknowledgement', async () => {
  const redis = await memory();
  const service = new CharacterChallenges({}, redis);
  await expect(service.claim(42, 'offer', 'match')).resolves.toEqual({
    id: 'offer',
    characterId: 'female7',
    targetPlayer: -1,
  });
  await redis.set(playerInGame(42), 'match');
  finish.mockRejectedValueOnce(new Error('network'));
  await expect(service.finish(payload)).rejects.toThrow('network');
  expect(await redis.hGetAll('njord:completed_character_challenges')).toEqual({ match: payload });
  finish.mockResolvedValue(
    OnlineCharacterChallenge.initialize({ id: 'offer', characterId: 'female7', status: 'WON' })
  );
  await service.flush();
  expect(finish.mock.calls.map(([value]) => value)).toEqual([payload, payload]);
  expect(await redis.hGetAll('njord:completed_character_challenges')).toEqual({});
  expect(await redis.hGetAll('njord:active_character_challenges')).toEqual({});
  expect(await redis.get(playerInGame(42), '')).toBe('');
});

it('expires a lost owner after ten minutes, settles a forfeit and frees its stale game reservation', async () => {
  const redis = await memory();
  const service = new CharacterChallenges({}, redis);
  await service.claim(42, 'offer', 'match');
  await redis.set(playerInGame(42), 'match');
  await redis.set(liveGameInfo('match'), { players: [42, -1, -2, -3], human: 42, lobbyId: 0 });
  await redis.set(gameData('match'), 'stale state');
  await vi.advanceTimersByTimeAsync(599999);
  await service.flush();
  expect(finish).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1);
  await service.flush();
  expect(finish).toHaveBeenCalledWith(
    { ...payload, playerScore: 25000, targetScore: 25000, forfeited: true },
    expect.anything()
  );
  expect(await redis.get(playerInGame(42), '')).toBe('');
  expect(await redis.get(liveGameInfo('match'), null)).toBeNull();
  expect(await redis.get(gameData('match'), null)).toBeNull();
  await service.flush();
  expect(finish).toHaveBeenCalledOnce();
});

it('renews an active owner and retains the latest scores, leaving another game reservation intact', async () => {
  const redis = await memory();
  const service = new CharacterChallenges({}, redis);
  await service.claim(42, 'offer', 'match');
  await vi.advanceTimersByTimeAsync(9 * 60000);
  await service.heartbeat({ ...payload, forfeited: true, expiresAt: Date.now() + 10 * 60000 });
  await vi.advanceTimersByTimeAsync(2 * 60000);
  await service.flush();
  expect(finish).not.toHaveBeenCalled();
  await redis.set(playerInGame(42), 'another-match');
  await vi.advanceTimersByTimeAsync(8 * 60000);
  await service.flush();
  expect(finish).toHaveBeenCalledWith({ ...payload, forfeited: true }, expect.anything());
  expect(await redis.get(playerInGame(42))).toBe('another-match');
});

it('retains ambiguous claim outcomes but removes rejected claims instead of leaving a stuck reservation', async () => {
  const redis = await memory();
  const service = new CharacterChallenges({}, redis);
  start.mockRejectedValueOnce(new Error('lost response'));
  await expect(service.claim(42, 'offer', 'match')).rejects.toThrow();
  expect(Object.keys(await redis.hGetAll('njord:active_character_challenges'))).toEqual(['match']);
  start.mockRejectedValueOnce({ code: 'permission_denied' });
  await expect(service.claim(43, 'other-offer', 'other-match')).rejects.toMatchObject({
    code: 'permission_denied',
  });
  expect(Object.keys(await redis.hGetAll('njord:active_character_challenges'))).toEqual(['match']);
});
