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

import { randomUUID } from 'node:crypto';
import { createDbConstructor } from '../database/db';
import { RedisClientMock } from '../helpers/cache/RedisClient';
import { makeHashes } from '../helpers/auth';
import type { Context } from '../context';
import { freyClient } from '../frey';
import { getAdminCreds } from '../tests/helpers';
import { getAccountStatistics } from './accountStatistics';

const db = createDbConstructor(true)();
let admin: Context;
let ordinary: Context;
let userId: number;
beforeAll(async () => {
  const credentials = await getAdminCreds();
  admin = {
    db,
    redisClient: new RedisClientMock(),
    locale: 'en',
    currentEventId: null,
    isInternalQuery: false,
    personId: credentials.id,
    authToken: credentials.hash,
  };
  const hashes = await makeHashes('annual-statistics');
  const person = await db
    .insertInto('person')
    .values({
      title: 'Statistics test',
      country: 'Test',
      email: randomUUID() + '@example.test',
      auth_hash: hashes.hash,
      auth_salt: hashes.salt,
      disabled: 0,
    })
    .returning('id')
    .executeTakeFirstOrThrow();
  userId = person.id;
  ordinary = { ...admin, personId: userId, authToken: hashes.clientHash };
});
afterAll(async () => {
  await db.deleteFrom('person').where('id', '=', userId).execute();
  await db.destroy();
});

it('rejects anonymous users, ordinary accounts, forged credentials and disabled superadmins', async () => {
  for (const context of [
    { ...admin, personId: null },
    { ...admin, authToken: null },
    { ...admin, authToken: 'invalid' },
    ordinary,
    { ...admin, personId: 2147483647 },
  ])
    await expect(freyClient.GetAccountStatistics({}, context)).rejects.toThrow();
  const rollback = new Error('test rollback');
  await expect(
    db.transaction().execute(async (trx) => {
      await trx
        .updateTable('person')
        .set({ disabled: 1 })
        .where('id', '=', admin.personId!)
        .execute();
      await expect(getAccountStatistics({ ...admin, db: trx })).rejects.toMatchObject({
        code: 'permission_denied',
      });
      throw rollback;
    })
  ).rejects.toBe(rollback);
});

it('returns current totals and a bounded 30-day activity window, excluding tournament bots', async () => {
  const rollback = new Error('test rollback');
  await expect(
    db.transaction().execute(async (trx) => {
      const context = { ...admin, db: trx };
      const before = await getAccountStatistics(context);
      const now = Date.parse(before.generatedAt);
      const hashes = await makeHashes('statistics-fixtures');
      const times = [now - 1000, now - 31 * 86400000, now + 86400000, null, now - 1000];
      await trx
        .insertInto('person')
        .values(
          times.map((time, index) => ({
            title: 'Statistics fixture',
            country: 'Test',
            email: randomUUID() + '@example.test',
            auth_hash: hashes.hash,
            auth_salt: hashes.salt,
            disabled: index === 4 ? 1 : 0,
            last_login: time === null ? null : new Date(time).toISOString(),
          }))
        )
        .execute();
      const bots = await trx.selectFrom('tournament_bot').select('person_id').execute();
      expect(bots.length).toBeGreaterThan(0);
      await trx
        .updateTable('person')
        .set({ disabled: 0, last_login: new Date(now - 1000).toISOString() })
        .where(
          'id',
          'in',
          bots.map((bot) => bot.person_id)
        )
        .execute();
      const result = await freyClient.GetAccountStatistics({}, context);
      expect(result.totalAccounts - before.totalAccounts).toBe(5);
      expect(result.activeAccounts - before.activeAccounts).toBe(1);
      expect(Date.parse(result.generatedAt) - Date.parse(result.activeSince)).toBe(30 * 86400000);
      expect(Object.keys(result).sort()).toEqual([
        'activeAccounts',
        'activeSince',
        'generatedAt',
        'totalAccounts',
      ]);
      throw rollback;
    })
  ).rejects.toBe(rollback);
});
