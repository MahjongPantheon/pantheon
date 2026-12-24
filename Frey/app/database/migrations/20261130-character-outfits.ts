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
    .addColumn('gems', 'integer', (column) => column.notNull().defaultTo(0))
    .addColumn('unlocked_bond_characters', sql`text[]`, (column) =>
      column.notNull().defaultTo(sql`ARRAY[]::text[]`)
    )
    .addColumn('active_bond_characters', sql`text[]`, (column) =>
      column.notNull().defaultTo(sql`ARRAY[]::text[]`)
    )
    .execute();
  await db.schema
    .alterTable('online_rating')
    .addCheckConstraint('online_gems_nonnegative', sql`gems >= 0`)
    .execute();
  await db.schema
    .alterTable('online_rating')
    .addCheckConstraint(
      'online_outfits_owned',
      sql`active_bond_characters <@ unlocked_bond_characters AND unlocked_bond_characters <@ owned_characters`
    )
    .execute();
  await db.schema
    .alterTable('online_character_action')
    .addColumn('awarded_gems', 'integer', (column) => column.notNull().defaultTo(0))
    .execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.alterTable('online_character_action').dropColumn('awarded_gems').execute();
  for (const name of ['online_gems_nonnegative', 'online_outfits_owned'])
    await db.schema.alterTable('online_rating').dropConstraint(name).execute();
  await db.schema
    .alterTable('online_rating')
    .dropColumn('gems')
    .dropColumn('unlocked_bond_characters')
    .dropColumn('active_bond_characters')
    .execute();
}
