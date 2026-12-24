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
    .addColumn('owned_shop_items', sql`text[]`, (column) =>
      column.notNull().defaultTo(sql`'{}'::text[]`)
    )
    .addColumn('selected_shop_items', sql`text[]`, (column) =>
      column.notNull().defaultTo(sql`ARRAY['stick:classic', 'surface:1']::text[]`)
    )
    .execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .alterTable('online_rating')
    .dropColumn('owned_shop_items')
    .dropColumn('selected_shop_items')
    .execute();
}
