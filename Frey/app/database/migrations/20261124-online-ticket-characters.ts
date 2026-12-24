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
    .addColumn('silver_tickets', 'integer', (column) => column.notNull().defaultTo(0))
    .addColumn('gold_tickets', 'integer', (column) => column.notNull().defaultTo(0))
    .addColumn('owned_characters', sql`text[]`, (column) =>
      column.notNull().defaultTo(sql`ARRAY['female1', 'female2']::text[]`)
    )
    .addColumn('selected_character', 'text', (column) => column.notNull().defaultTo('female1'))
    .execute();
  await db.schema
    .alterTable('online_rating')
    .addCheckConstraint(
      'online_tickets_nonnegative',
      sql`silver_tickets >= 0 AND gold_tickets >= 0`
    )
    .execute();
  await db.schema
    .alterTable('online_rating')
    .addCheckConstraint('online_character_owned', sql`selected_character = ANY(owned_characters)`)
    .execute();
  await db.schema
    .alterTable('online_rating')
    .addCheckConstraint(
      'online_characters_valid',
      sql`owned_characters @> ARRAY['female1', 'female2']::text[] AND owned_characters <@ ARRAY['female1','female2','female3','female4','female5','female6','female7','female8','female9','female10','female11','female12','female13','female14','male1','male2','male3','male4']::text[]`
    )
    .execute();
  await db.schema
    .createTable('online_character_action')
    .addColumn('person_id', 'integer', (column) =>
      column.notNull().references('online_rating.person_id').onDelete('cascade')
    )
    .addColumn('request_id', 'varchar(80)', (column) => column.notNull())
    .addColumn('operation', 'varchar(8)', (column) => column.notNull())
    .addColumn('ticket_type', 'varchar(8)', (column) => column.notNull())
    .addColumn('acquired_character', 'text')
    .addColumn('created_at', 'timestamptz', (column) => column.notNull().defaultTo(sql`now()`))
    .addPrimaryKeyConstraint('online_character_action_pk', ['person_id', 'request_id'])
    .execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.dropTable('online_character_action').execute();
  for (const name of [
    'online_tickets_nonnegative',
    'online_character_owned',
    'online_characters_valid',
  ])
    await db.schema.alterTable('online_rating').dropConstraint(name).execute();
  await db.schema
    .alterTable('online_rating')
    .dropColumn('silver_tickets')
    .dropColumn('gold_tickets')
    .dropColumn('owned_characters')
    .dropColumn('selected_character')
    .execute();
}
