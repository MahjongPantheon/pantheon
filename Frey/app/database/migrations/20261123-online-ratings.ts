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
    .createTable('online_rating')
    .addColumn('person_id', 'integer', (column) =>
      column.primaryKey().references('person.id').onDelete('cascade')
    )
    .addColumn('points', 'integer', (column) => column.notNull().defaultTo(0))
    .addColumn('rank', 'varchar(16)', (column) => column.notNull().defaultTo('NOVICE'))
    .addCheckConstraint('online_rating_points_nonnegative', sql`points >= 0`)
    .addCheckConstraint(
      'online_rating_rank_range',
      sql`rank in ('NOVICE', 'ROOKIE', 'ADVANCED', 'EXPERT', 'MASTER', 'GRANDMASTER')`
    )
    .execute();
  await db.schema
    .createTable('online_rating_session')
    .addColumn('match_id', 'varchar(128)', (column) => column.primaryKey())
    .addColumn('fingerprint', 'text', (column) => column.notNull())
    .addColumn('changes', 'jsonb', (column) => column.notNull())
    .addColumn('created_at', 'timestamptz', (column) => column.notNull().defaultTo(sql`now()`))
    .execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.dropTable('online_rating_session').execute();
  await db.schema.dropTable('online_rating').execute();
}
