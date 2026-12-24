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
import type { Database } from '../db';

/** Leave the original broadcast in sent history so its request ID stays reserved. */
export async function expireOnlineMessages(db: Database) {
  return db
    .deleteFrom('online_message_recipient')
    .where(
      'message_id',
      'in',
      db
        .selectFrom('online_message')
        .select('id')
        .where('expires_at', '<=', sql<Date>`now()`)
    )
    .executeTakeFirst();
}
