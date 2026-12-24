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
import { Pool } from 'pg';
import { env } from '../app/helpers/env';
import { Database } from '../app/database/schema';

async function sendStats() {
  const db = new Kysely<Database>({
    dialect: new PostgresDialect({
      pool: new Pool({
        host: env.db.host,
        database: 'frey2',
        user: env.db.username,
        password: env.db.password,
        port: env.db.port,
      }),
    }),
  });

  const [{ count }] = await db
    .selectFrom('person')
    .select(({ fn }) => fn.count<number>('person.id').as('count'))
    .execute();

  const [{ count: deadCount }] = await db
    .selectFrom('person')
    .select(({ fn }) => fn.count<number>('person.id').as('count'))
    .where((qb) =>
      qb.or([
        qb(
          'last_login',
          '<',
          new Date(new Date().getTime() - 30 * 24 * 60 * 60 * 1000).toISOString()
        ),
        qb('last_login', 'is', null),
      ])
    )
    .execute();

  await fetch(env.huginUrl + '/addMetric', {
    method: 'post',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify([{ m: 'registered_users', v: count, s: 'frey' }]),
  });

  await fetch(env.huginUrl + '/addMetric', {
    method: 'post',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify([{ m: 'inactive_users', v: deadCount, s: 'frey' }]),
  });
}

sendStats()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error('Failed to send person stats', e);
    process.exit(1);
  });
