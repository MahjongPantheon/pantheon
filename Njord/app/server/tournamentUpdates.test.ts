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

import { createServer } from 'node:http';
import { once } from 'node:events';
import { UpdatePantheonTournaments, GetPantheonLobbyPlayers } from 'tsclients/proto/njord.pb';
import { RedisClientMock } from '../util/RedisClient';
import { tournamentChanges } from '../util/redisSchema';
import { tournamentUpdates } from './tournamentUpdates';

it('authenticates the internal callback and broadcasts to game consumers over Redis', async () => {
  const redis = new RedisClientMock();
  const server = createServer(
    tournamentUpdates(redis, 'test-secret', async () => [12, 12, 8, 0, -100])
  );
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Missing listener');
  const config = { baseURL: `http://127.0.0.1:${address.port}`, prefix: '/v2' };
  const authorized = { ...config, headers: { 'X-Internal-Query-Secret': 'test-secret' } };
  try {
    await expect(GetPantheonLobbyPlayers({ eventId: 99 }, config)).rejects.toMatchObject({
      code: 'permission_denied',
    });
    expect(await GetPantheonLobbyPlayers({ eventId: 99 }, authorized)).toEqual({
      playerIds: [8, 12],
    });
    await expect(GetPantheonLobbyPlayers({ eventId: 0 }, authorized)).rejects.toMatchObject({
      code: 'invalid_argument',
    });
    await expect(UpdatePantheonTournaments({}, config)).rejects.toMatchObject({
      code: 'permission_denied',
    });
    await expect(UpdatePantheonTournaments({}, authorized)).rejects.toMatchObject({
      code: 'unavailable',
    });
    let first = 0;
    let second = 0;
    const stopFirst = await redis.subscribe(tournamentChanges(), () => {
      first++;
    });
    const stopSecond = await redis.subscribe(tournamentChanges(), () => {
      second++;
    });
    expect(await UpdatePantheonTournaments({}, authorized)).toEqual({ success: true });
    expect([first, second]).toEqual([1, 1]);
    await stopFirst();
    await stopSecond();
    await expect(UpdatePantheonTournaments({}, authorized)).rejects.toMatchObject({
      code: 'unavailable',
    });
  } finally {
    server.closeAllConnections();
    await new Promise<void>((resolve) => {
      server.close(() => resolve());
    });
  }
});
