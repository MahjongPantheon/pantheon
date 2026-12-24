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

import { sql } from 'kysely';
import type { Context } from '../context';
import { createDbConstructor } from '../database/db';
import { RedisClientMock } from '../helpers/cache/RedisClient';
import { env } from '../helpers/env';
import { approveRegistration, authorize, requestRegistration } from '../models/auth';
import { getOnlineAccount } from '../models/onlineCoins';

/** Scoped browser data: never broadcast test notifications to unrelated wallets. */
async function main() {
  if (!env.development) throw new Error('Messages fixtures require development');
  const [operation, batch] = process.argv.slice(2);
  if (!/^[a-f0-9-]{36}$/.test(batch ?? '')) throw new Error('Provide a UUID batch');
  const db = createDbConstructor()();
  const prefix = 'messages-' + batch;
  try {
    if (operation === 'cleanup') {
      await db.deleteFrom('online_message').where('request_id', '=', prefix).execute();
      await db
        .deleteFrom('person')
        .where('email', 'like', prefix + '-%@test.com')
        .execute();
      return;
    }
    if (operation !== 'create') throw new Error('Choose create or cleanup');
    const accounts = [];
    for (const role of ['admin', 'player', 'other', 'offline']) {
      const email = prefix + '-' + role + '@test.com';
      const password = 'SomeStrongPassword123321';
      await approveRegistration(
        db,
        await requestRegistration(db, { email, password, title: 'Messages fixture' })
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
      if (role === 'admin')
        await db
          .updateTable('person')
          .set({ is_superadmin: 1 })
          .where('id', '=', credentials.personId)
          .execute();
      if (role === 'player' || role === 'other') {
        await getOnlineAccount(context);
        await db
          .updateTable('online_rating')
          .set({ coins: 3000, welcome_completed: true })
          .where('person_id', '=', credentials.personId)
          .execute();
      }
      accounts.push({ role, email, password, ...credentials });
    }
    const row = await db
      .insertInto('online_message')
      .values({
        request_id: prefix,
        sender_id: accounts[0].personId,
        subject: 'Little Sparrow news',
        expires_at: sql<Date>`now() + interval '168 hours'`,
        body: '**Welcome to the café**\nA *small* __thank you__ for playing.\n![A wishing crystal](http://skadi.pantheon.local/assets/gem.svg)',
        resources: JSON.stringify({ coins: 125, gems: 7, silverTickets: 2, goldTickets: 1 }),
        recipient_count: 2,
      })
      .returning('id')
      .executeTakeFirstOrThrow();
    await db
      .insertInto('online_message_recipient')
      .values(
        accounts
          .filter((account) => ['player', 'other'].includes(account.role))
          .map((account) => ({ message_id: row.id, person_id: account.personId }))
      )
      .execute();
    console.log('MESSAGES_FIXTURE ' + JSON.stringify({ accounts, messageId: row.id }));
  } finally {
    await db.destroy();
  }
}
void main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
