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
import type { Database } from '../database/db';
import { ExistsError } from './errors';

/** Call inside the writer's transaction. Serialize email claims across account paths. */
export async function assertEmailAvailable(db: Database, email: string, exceptPersonId?: number) {
  const normalized = email.trim().toLowerCase();
  await sql`select pg_advisory_xact_lock(hashtextextended(${'frey-email:' + normalized}, 0))`.execute(
    db
  );
  let query = db
    .selectFrom('person')
    .select('id')
    .where(sql<boolean>`lower(email) = ${normalized}`);
  if (exceptPersonId !== undefined) query = query.where('id', '!=', exceptPersonId);
  if (await query.executeTakeFirst()) throw new ExistsError('Email is already registered');
}
