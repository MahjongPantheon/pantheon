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

import { Kysely, PostgresDialect } from 'kysely';
import { Database } from '../db';
import { Pool } from 'pg';
import { env } from '../../helpers/env';

export async function cleanup() {
  const oldDb = new Kysely<Database>({
    dialect: new PostgresDialect({
      pool: new Pool({
        host: env.db.host,
        database: 'frey2_unit',
        user: env.db.username,
        password: env.db.password,
        port: env.db.port,
      }),
    }),
  });

  const tables = await oldDb
    // @ts-expect-error
    .selectFrom('information_schema.tables')
    // @ts-expect-error
    .select('table_name')
    .where('table_schema', 'not in', ['pg_catalog', 'information_schema'])
    .execute();

  for (const t of tables) {
    if (process.env.NODE_ENV === 'test' && process.env.TEST_VERBOSE === 'true') {
      console.log('Cleaning up table', t.table_name);
    }

    await oldDb.schema.dropTable(t.table_name).ifExists().cascade().execute();
  }
}
