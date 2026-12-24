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

import { createHash, randomBytes } from 'node:crypto';
import { guestIdBoundary, isGuestId } from '../../../Common/guests';
import type { IRedisClient } from '../util/RedisClient';

const lifetimeSeconds = 30 * 24 * 60 * 60;
const key = (token: string) => 'njord:guest:' + createHash('sha256').update(token).digest('hex');

/** Temporary gameplay identities: no Frey account, wallet or rating is created. */
export class GuestSessions {
  constructor(private readonly redis: IRedisClient) {}

  async create() {
    const personId = guestIdBoundary - (await this.redis.incr('njord:guest:sequence'));
    if (!isGuestId(personId)) throw new Error('Guest identity range exhausted');
    const authToken = 'guest:' + randomBytes(32).toString('hex');
    await this.redis.set(key(authToken), personId);
    await this.redis.expire(key(authToken), lifetimeSeconds);
    return { personId, authToken };
  }

  async authorize(personId: number, authToken: string) {
    if (!isGuestId(personId) || !/^guest:[a-f0-9]{64}$/.test(authToken)) return false;
    if ((await this.redis.get<number | null>(key(authToken), null)) !== personId) return false;
    await this.redis.expire(key(authToken), lifetimeSeconds);
    return true;
  }
}
