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

import { FileMigrationProvider, Migrator } from 'kysely/migration';
import { Kysely, PostgresDialect } from 'kysely';
import { Database } from '../schema';
import { Pool } from 'pg';
import { env } from '../../helpers/env';
import { promises as fs } from 'fs';
import path from 'path';

export async function migrateToLatest(mock?: boolean) {
  const db = new Kysely<Database>({
    dialect: new PostgresDialect({
      pool: new Pool({
        host: env.db.host,
        port: env.db.port,
        database: mock ? 'frey2_unit' : env.db.dbname,
        user: env.db.username,
        password: env.db.password,
      }),
    }),
    log(event) {
      if (process.env.NODE_ENV === 'test' && process.env.TEST_VERBOSE !== 'true') {
        return;
      }
      if (event.level === 'error') {
        console.error('Query failed : ', {
          durationMs: event.queryDurationMillis,
          error: event.error,
          sql: event.query.sql,
          params: event.query.parameters,
        });
      } else {
        // `'query'`
        console.log('Query executed : ', {
          durationMs: event.queryDurationMillis,
          sql: event.query.sql,
          params: event.query.parameters,
        });
      }
    },
  });

  const migrator = new Migrator({
    db,
    provider: new FileMigrationProvider({
      fs,
      path,
      // This needs to be an absolute path.
      migrationFolder: path.join(__dirname, '../migrations'),
    }),
  });

  const { error, results } = await migrator.migrateToLatest();

  results?.forEach((it) => {
    if (process.env.NODE_ENV === 'test' && process.env.TEST_VERBOSE !== 'true') {
      return;
    }
    if (it.status === 'Success') {
      console.log(`migration "${it.migrationName}" was executed successfully`);
    } else if (it.status === 'Error') {
      console.error(`failed to execute migration "${it.migrationName}"`);
    }
  });

  if (error) {
    console.error('failed to migrate');
    console.error(error);
    process.exit(1);
  }

  await db.destroy();
}
