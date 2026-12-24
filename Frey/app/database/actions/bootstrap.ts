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

import { createDbConstructor, createRedisConstructor } from '../db';
import { createAccount } from '../../models/persons';
import { Rights } from '../../helpers/rights';

export async function bootstrapAdmin(mockdb?: boolean) {
  const db = createDbConstructor(mockdb)();
  const redisClient = await createRedisConstructor()();

  await db.deleteFrom('person').where('email', '=', 'admin@localhost.localdomain').execute();

  const ret = await createAccount(
    db,
    redisClient,
    {
      city: '',
      country: '',
      email: 'admin@localhost.localdomain',
      password: '123456',
      phone: '',
      tenhouId: '',
      title: 'Adminstrator',
    },
    {
      authToken: '',
      currentEventId: null,
      locale: '',
      personId: null,
      db,
      redisClient,
      isInternalQuery: true,
    }
  );

  await db.updateTable('person').set({ is_superadmin: 1 }).where('id', '=', ret.personId).execute();
  await db
    .insertInto('person_access')
    .values({
      acl_name: Rights.GET_PERSONAL_INFO_WITH_PRIVATE_DATA,
      acl_value: 1,
      person_id: ret.personId,
      event_id: -1,
    })
    .execute();

  return ret.personId;
}
