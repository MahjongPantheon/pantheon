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

import { createTwirpServer, TwirpError } from 'twirpscript';
import { createNjord } from 'tsclients/proto/njord.pb';
import type { IncomingMessage } from 'node:http';
import type { IRedisClient } from '../util/RedisClient';
import { tournamentChanges } from '../util/redisSchema';

/** Internal Mimir callback on the existing HTTP listener, fanned out to game consumers. */
export function tournamentUpdates(redis: IRedisClient, secret: string) {
  const services = [
    createNjord({
      UpdatePantheonTournaments: async () => {
        const consumers = await redis.publish(tournamentChanges(), true);
        if (!consumers)
          throw new TwirpError({ code: 'unavailable', msg: 'Tournament consumers are not ready' });
        return { success: true };
      },
    }),
  ];
  return createTwirpServer<unknown, typeof services, IncomingMessage>(services, {
    prefix: '/v2',
    debug: false,
  }).use(async (request, _context, next) => {
    if (!secret || request.headers['x-internal-query-secret'] !== secret)
      throw new TwirpError({ code: 'permission_denied', msg: 'Internal query required' });
    return next();
  });
}
