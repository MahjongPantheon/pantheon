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

import { RecordOnlineSessionResponse } from 'tsclients/proto/frey.pb';
import { GamingSessions, pendingGamingSessions, pendingFriendlySessions } from './GamingSessions';
import { RedisClientMock } from '../../util/RedisClient';

afterEach(() => vi.restoreAllMocks());
it('retries friendly history only through its dedicated RPC and never falls back to ranked settlement', async () => {
  const payload = { matchId: 'friendly-outbox', lobbyId: 0, players: [], friendly: true };
  const redis = new RedisClientMock();
  const fetcher = vi
    .spyOn(globalThis, 'fetch')
    .mockRejectedValueOnce(new Error('Older Mimir unavailable'))
    .mockResolvedValue(
      new Response(new Uint8Array(RecordOnlineSessionResponse.encode({ changes: [] })), {
        headers: { 'Content-Type': 'application/protobuf' },
      })
    );
  await expect(new GamingSessions({}, redis).record(payload)).rejects.toThrow();
  expect(await redis.hGetAll(pendingFriendlySessions)).toEqual({ [payload.matchId]: payload });
  expect(await redis.hGetAll(pendingGamingSessions)).toEqual({});
  await new GamingSessions({}, redis).flush();
  expect(await redis.hGetAll(pendingFriendlySessions)).toEqual({});
  expect(fetcher.mock.calls.every(([url]) => String(url).endsWith('/RecordFriendlySession'))).toBe(
    true
  );
});
it('keeps failed completions in Redis and resumes delivery after consumer replacement', async () => {
  const payload = {
    matchId: 'persistent-gaming',
    lobbyId: 0,
    players: [],
    game: '{"facts":"frozen"}',
  };
  const redis = new RedisClientMock();
  const response = { changes: [] };
  const fetcher = vi
    .spyOn(globalThis, 'fetch')
    .mockRejectedValueOnce(new Error('Mimir unavailable'))
    .mockResolvedValue(
      new Response(new Uint8Array(RecordOnlineSessionResponse.encode(response)), {
        headers: { 'Content-Type': 'application/protobuf' },
      })
    );
  await expect(
    new GamingSessions({ INTERNAL_QUERY_SECRET: 'test-secret' }, redis).record(payload)
  ).rejects.toThrow();
  expect(await redis.hGetAll(pendingGamingSessions)).toEqual({ [payload.matchId]: payload });
  await new GamingSessions({ INTERNAL_QUERY_SECRET: 'test-secret' }, redis).flush();
  expect(await redis.hGetAll(pendingGamingSessions)).toEqual({});
  expect(fetcher).toHaveBeenCalledTimes(2);
  expect(String(fetcher.mock.calls[1][0])).toContain('/common.Mimir/RecordGamingSession');
  expect(fetcher.mock.calls[1][1]?.headers).toMatchObject({
    'X-Internal-Query-Secret': 'test-secret',
  });
});
