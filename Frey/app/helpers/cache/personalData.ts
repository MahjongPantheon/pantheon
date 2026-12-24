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

import { getPersonalInfoCacheKey } from './schema';
import { IRedisClient } from './RedisClient';
import { Database } from '../../database/db';
import { selectPersonProfile } from '../../database/profiles';
import type { InferResult } from 'kysely';

// Authentication and profiles share this cache and its existing invalidation paths.
const selectCachedPersonalData = (db: Database) =>
  selectPersonProfile(db).select(['person.auth_hash', 'person.is_superadmin', 'person.last_login']);

export type PersonalInfoData = InferResult<ReturnType<typeof selectCachedPersonalData>>;

export const getCachedPersonalData = async (
  db: Database,
  redisClient: IRedisClient,
  id: number
) => {
  const cached = await redisClient.get<PersonalInfoData | null>(getPersonalInfoCacheKey(id), null);
  if (cached !== null) {
    return cached;
  }
  const data = await selectCachedPersonalData(db).where('person.id', '=', id).execute();
  await redisClient.set<PersonalInfoData>(getPersonalInfoCacheKey(id), data);
  return data;
};
