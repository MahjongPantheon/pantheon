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

import { Kysely } from 'kysely';

export async function up(db: Kysely<unknown>): Promise<void> {
  // Existing balances stay intact. Future accounts receive their initial coins
  // together with the welcome acknowledgement instead of at wallet creation.
  await db.schema
    .alterTable('online_rating')
    .alterColumn('coins', (column) => column.setDefault(0))
    .execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .alterTable('online_rating')
    .alterColumn('coins', (column) => column.setDefault(3000))
    .execute();
}
