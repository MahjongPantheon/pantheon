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
import type { Context } from '../context';
import { createDbConstructor } from '../database/db';
import { RedisClientMock } from '../helpers/cache/RedisClient';
import { ActionNotAllowedError, DataMalformedError, InvalidInputError } from '../helpers/errors';
import { createUser, makeFreyClient, makeUniqueEmail } from '../tests/helpers';
import { registerCodeAccount } from './codeAccounts';
import { updateOnlineNickname } from './persons';

describe('Confirmed account online nickname editor', () => {
  const db = createDbConstructor(true)();
  const redisClient = new RedisClientMock();
  let people: Array<{ personId: number; authToken: string }>;
  const context = (index = 0): Context => ({
    db,
    redisClient,
    locale: 'en',
    ...people[index],
    currentEventId: null,
    isInternalQuery: false,
  });
  const headers = (index = 0) => ({
    'X-Current-Person-Id': String(people[index].personId),
    'X-Auth-Token': people[index].authToken,
  });
  beforeAll(async () => {
    people = await Promise.all([0, 1].map(() => createUser(makeFreyClient(), makeUniqueEmail())));
    people.push(await registerCodeAccount(db, { username: 'c' + randomUUID().slice(0, 10) }));
  });
  beforeEach(async () => {
    await db
      .updateTable('person')
      .set({ nickname: '' })
      .where(
        'id',
        'in',
        people.map((p) => p.personId)
      )
      .execute();
  });
  afterAll(async () => {
    await db
      .deleteFrom('person')
      .where(
        'id',
        'in',
        people.map((p) => p.personId)
      )
      .execute();
    await db.destroy();
  });

  it('updates only the caller’s online nickname through the authenticated API', async () => {
    const before = await db
      .selectFrom('person')
      .selectAll()
      .where('id', '=', people[0].personId)
      .executeTakeFirstOrThrow();
    expect(
      await makeFreyClient().UpdateOnlineNickname(
        { nickname: '  Cafe\u0301桃  ' },
        { headers: headers() }
      )
    ).toEqual({ success: true });
    const after = await db
      .selectFrom('person')
      .selectAll()
      .where('id', '=', people[0].personId)
      .executeTakeFirstOrThrow();
    expect(after).toEqual({ ...before, nickname: 'Café桃', last_update: after.last_update });
    const {
      people: [profile],
    } = await makeFreyClient().GetPersonalInfo(
      { ids: [people[0].personId] },
      { headers: headers() }
    );
    expect(profile.nickname).toBe('Café桃');
    expect(profile.title).toBe(before.title);
  });

  it('rejects unauthenticated, invalid-token and code-phrase accounts even for internal calls', async () => {
    await expect(
      updateOnlineNickname(
        db,
        redisClient,
        { nickname: 'Name' },
        { ...context(), personId: null, authToken: null, isInternalQuery: true }
      )
    ).rejects.toBeInstanceOf(ActionNotAllowedError);
    await expect(
      updateOnlineNickname(
        db,
        redisClient,
        { nickname: 'Name' },
        { ...context(), authToken: 'invalid' }
      )
    ).rejects.toBeInstanceOf(InvalidInputError);
    await expect(
      updateOnlineNickname(
        db,
        redisClient,
        { nickname: 'Name' },
        { ...context(2), isInternalQuery: true }
      )
    ).rejects.toBeInstanceOf(ActionNotAllowedError);
    await expect(
      makeFreyClient().UpdateOnlineNickname({ nickname: 'Name' }, { headers: headers(2) })
    ).rejects.toMatchObject({ code: 'permission_denied' });
  });

  it('resolves case-insensitive nickname races with one winner and one useful error', async () => {
    const results = await Promise.allSettled(
      [0, 1].map((index) =>
        updateOnlineNickname(
          db,
          redisClient,
          { nickname: index ? 'nAmE桃' : 'Name桃' },
          context(index)
        )
      )
    );
    expect(results.filter((item) => item.status === 'fulfilled')).toHaveLength(1);
    expect(results.find((item) => item.status === 'rejected')).toMatchObject({
      reason: { code: 'already_exists', msg: 'Nickname is already taken' },
    });
    const owner = results.findIndex((item) => item.status === 'fulfilled');
    await expect(
      updateOnlineNickname(db, redisClient, { nickname: 'NAME桃' }, context(owner))
    ).resolves.toEqual({ success: true });
  });

  it('counts Unicode characters, rejects controls and allows the shared NoName fallback', async () => {
    for (const nickname of ['a'.repeat(13), 'bad\nname'])
      await expect(
        updateOnlineNickname(db, redisClient, { nickname }, context())
      ).rejects.toBeInstanceOf(DataMalformedError);
    await updateOnlineNickname(db, redisClient, { nickname: '桃'.repeat(12) }, context());
    for (const nickname of ['', 'NoName']) {
      await updateOnlineNickname(db, redisClient, { nickname }, context());
      expect(
        (
          await db
            .selectFrom('person')
            .select('nickname')
            .where('id', '=', people[0].personId)
            .executeTakeFirstOrThrow()
        ).nickname
      ).toBe('');
    }
  });
});
