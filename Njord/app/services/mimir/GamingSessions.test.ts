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

import { RecordOnlineSessionResponse, GetOnlineRatingsResponse } from 'tsclients/proto/frey.pb';
import {
  GamingSessions,
  pendingGamingSessions,
  pendingFriendlySessions,
  pendingPracticeSessions,
} from './GamingSessions';
import { RedisClientMock } from '../../util/RedisClient';

afterEach(() => vi.restoreAllMocks());

it('loads authoritative ranks from Mimir and excludes guest identities', async () => {
  const ratings = [{ personId: 7, rank: 'EXPERT' as const, rating: 1000 }];
  const fetcher = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
    new Response(new Uint8Array(GetOnlineRatingsResponse.encode({ ratings })), {
      headers: { 'Content-Type': 'application/protobuf' },
    })
  );
  const sessions = new GamingSessions({ MIMIR_URL_INTERNAL: 'http://mimir.test' });
  expect(await sessions.getRatings([-1000001])).toEqual([]);
  expect(fetcher).not.toHaveBeenCalled();
  expect(await sessions.getRatings([7, -1000001])).toEqual(ratings);
  expect(fetcher).toHaveBeenCalledOnce();
  expect(String(fetcher.mock.calls[0][0])).toBe(
    'http://mimir.test/v2/common.Mimir/GetGamingRatings'
  );
});

it.each(['friendly', 'practice'] as const)(
  'retries %s history only through its dedicated RPC and never falls back to ranked settlement',
  async (mode) => {
    const payload = { matchId: mode + '-outbox', lobbyId: 0, players: [], [mode]: true };
    const pending = mode === 'practice' ? pendingPracticeSessions : pendingFriendlySessions;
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
    expect(await redis.hGetAll(pending)).toEqual({ [payload.matchId]: payload });
    expect(await redis.hGetAll(pendingGamingSessions)).toEqual({});
    await new GamingSessions({}, redis).flush();
    expect(await redis.hGetAll(pending)).toEqual({});
    expect(
      fetcher.mock.calls.every(([url]) =>
        String(url).endsWith(
          mode === 'practice' ? '/RecordPracticeSession' : '/RecordFriendlySession'
        )
      )
    ).toBe(true);
  }
);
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
