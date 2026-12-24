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
import { Pool, types } from 'pg';
import type { Schema } from './schema.js';

export function createDb(database = process.env.PHINX_DB_HUGIN_NAME ?? 'hugin') {
  return new Kysely<Schema>({
    dialect: new PostgresDialect({
      pool: new Pool({
        host: process.env.PHINX_DB_HUGIN_HOST ?? 'db.pantheon.internal',
        port: Number(process.env.PHINX_DB_HUGIN_PORT ?? '5432'),
        user: process.env.PHINX_DB_HUGIN_USER ?? 'hugin',
        password: process.env.PHINX_DB_HUGIN_PASS ?? 'pgpass',
        database,
        max: Number(process.env.HUGIN_DB_POOL_SIZE ?? '4'),
        connectionTimeoutMillis: 5000,
        idleTimeoutMillis: 30_000,
        options: '-c timezone=UTC',
        types: {
          getTypeParser: (oid) =>
            oid === 1114 || oid === 1082 ? (value: string) => value : types.getTypeParser(oid),
        },
      }),
    }),
  });
}
