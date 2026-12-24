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
    .createTable('tournament_bot')
    .addColumn('slot', 'integer', (c) => c.primaryKey())
    .addColumn('person_id', 'integer', (c) => c.notNull().unique().references('person.id'))
    .addCheckConstraint('tournament_bot_slot', sql`slot BETWEEN 1 AND 3`)
    .execute();
  // An empty password hash cannot authenticate. Keep these identities available
  // for historical results even if this migration is rolled back.
  for (let slot = 1; slot <= 3; slot++) {
    await sql`WITH account AS (
      INSERT INTO person (auth_hash, auth_salt, country, disabled, email, title, nickname)
      VALUES ('', '', '', 1, ${`tournament-bot-${slot}@pantheon.invalid`}, ${`Bot player ${slot}`}, ${`Bot ${slot}`})
      RETURNING id
    ) INSERT INTO tournament_bot (slot, person_id) SELECT ${slot}, id FROM account`.execute(db);
  }
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.dropTable('tournament_bot').execute();
}
