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

import type { Context } from '../context';
import { createDbConstructor } from '../database/db';
import { RedisClientMock } from '../helpers/cache/RedisClient';
import { env } from '../helpers/env';
import { approveRegistration, authorize, requestRegistration } from '../models/auth';
import { getOnlineAccount } from '../models/onlineCoins';

/** Disposable, container-only account for the real-service shop browser check. */
async function main() {
  if (!env.development) throw new Error('Shop fixtures require the development environment');
  const [operation, batch] = process.argv.slice(2);
  if (!/^[a-f0-9-]{36}$/.test(batch ?? '')) throw new Error('Provide a UUID fixture batch');
  const db = createDbConstructor()();
  const email = 'shop-' + batch + '@test.com';
  try {
    if (operation === 'cleanup') {
      await db.deleteFrom('person').where('email', '=', email).execute();
      return;
    }
    if (operation !== 'create') throw new Error('Choose create or cleanup');
    const password = 'SomeStrongPassword123321';
    await approveRegistration(
      db,
      await requestRegistration(db, { email, password, title: 'Shop fixture' })
    );
    const credentials = await authorize(db, { email, password });
    const context: Context = {
      db,
      ...credentials,
      locale: 'en',
      redisClient: new RedisClientMock(),
      currentEventId: null,
      isInternalQuery: false,
    };
    await getOnlineAccount(context);
    await db
      .updateTable('online_rating')
      .set({ gems: 25, coins: 36000, welcome_completed: true })
      .where('person_id', '=', credentials.personId)
      .execute();
    console.log('SHOP_FIXTURE ' + JSON.stringify({ email, password, ...credentials }));
  } finally {
    await db.destroy();
  }
}
void main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
