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

import { Kysely, sql } from 'kysely';

export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .alterTable('online_message')
    .addColumn('prize_recipient_id', 'integer')
    .addColumn('expires_after_claim_days', 'integer', (column) => column.notNull().defaultTo(0))
    .execute();
  await sql`alter table online_message add constraint online_message_claim_expiration check (expires_after_claim_days in (0, 7))`.execute(
    db
  );
}
export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .alterTable('online_message')
    .dropColumn('prize_recipient_id')
    .dropColumn('expires_after_claim_days')
    .execute();
}
