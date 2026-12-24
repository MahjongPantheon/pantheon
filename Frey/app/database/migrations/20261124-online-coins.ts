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
    .alterTable('online_rating')
    .addColumn('coins', 'integer', (column) => column.notNull().defaultTo(3000))
    .addColumn('last_coin_refill_at', 'timestamptz')
    .execute();
  await db.schema
    .alterTable('online_rating')
    .addCheckConstraint('online_coins_nonnegative', sql`coins >= 0`)
    .execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .alterTable('online_rating')
    .dropColumn('last_coin_refill_at')
    .dropColumn('coins')
    .execute();
}
