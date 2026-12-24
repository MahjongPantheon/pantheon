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

import type { Context } from '../context';
import { createDbConstructor } from '../database/db';
import { RedisClientMock } from '../helpers/cache/RedisClient';
import { ActionNotAllowedError, InvalidInputError } from '../helpers/errors';
import { createUser, makeFreyClient, makeUniqueEmail } from '../tests/helpers';
import { creditGamingAchievement } from './achievementRewards';
import { getOnlineAccount } from './onlineCoins';

describe('Once-only gaming achievement rewards', () => {
  const db = createDbConstructor(true)();
  let credentials: { personId: number; authToken: string };
  const context = (): Context => ({
    db,
    redisClient: new RedisClientMock(),
    locale: 'en',
    ...credentials,
    currentEventId: null,
    isInternalQuery: true,
  });
  const payload = (achievementId = 'played-1') => ({
    personId: credentials.personId,
    achievementId,
  });
  beforeAll(async () => {
    credentials = await createUser(makeFreyClient(), makeUniqueEmail());
  });
  beforeEach(async () => {
    await db
      .deleteFrom('online_achievement_reward')
      .where('person_id', '=', credentials.personId)
      .execute();
    await db.deleteFrom('online_rating').where('person_id', '=', credentials.personId).execute();
  });
  afterAll(async () => {
    await db.deleteFrom('person').where('id', '=', credentials.personId).execute();
    await db.destroy();
  });

  it('only accepts internal calls with known achievements and existing players', async () => {
    await expect(
      creditGamingAchievement({ ...context(), isInternalQuery: false }, payload())
    ).rejects.toBeInstanceOf(ActionNotAllowedError);
    await expect(
      makeFreyClient().CreditGamingAchievement(payload(), {
        headers: {
          'x-current-person-id': String(credentials.personId),
          'x-auth-token': credentials.authToken,
        },
      })
    ).rejects.toMatchObject({ code: 'permission_denied' });
    for (const data of [
      { ...payload(), personId: -1 },
      { ...payload(), personId: 2147483647 },
      payload('unknown'),
    ])
      await expect(creditGamingAchievement(context(), data)).rejects.toBeInstanceOf(
        InvalidInputError
      );
    expect(await db.selectFrom('online_achievement_reward').selectAll().execute()).toEqual([]);
  });

  it('pays exactly 2,000 coins once under concurrent requests, and persists the receipt', async () => {
    const results = await Promise.all(
      Array.from({ length: 5 }, () => creditGamingAchievement(context(), payload()))
    );
    expect(
      results.every(
        (result) => result.account.coins === 2000 && result.claimedAt === results[0].claimedAt
      )
    ).toBe(true);
    expect((await getOnlineAccount(context())).coins).toBe(2000);
    const freshDb = createDbConstructor(true)();
    try {
      expect(await creditGamingAchievement({ ...context(), db: freshDb }, payload())).toEqual(
        results[0]
      );
    } finally {
      await freshDb.destroy();
    }
    expect((await creditGamingAchievement(context(), payload('won-1'))).account.coins).toBe(4000);
  });

  it('does not undo spending or award coins again when a successful claim is retried', async () => {
    const first = await creditGamingAchievement(context(), payload());
    await db
      .updateTable('online_rating')
      .set({ coins: 123, points: 987000, rank: 'EXPERT' })
      .where('person_id', '=', credentials.personId)
      .execute();
    const retried = await creditGamingAchievement(context(), payload());
    expect(retried.claimedAt).toBe(first.claimedAt);
    expect(retried.account).toMatchObject({ coins: 123, rating: { rating: 987, rank: 'EXPERT' } });
  });

  it('rolls back the receipt and balance on overflow, allowing a later safe claim', async () => {
    await getOnlineAccount(context());
    await db
      .updateTable('online_rating')
      .set({ coins: 2147481648 })
      .where('person_id', '=', credentials.personId)
      .execute();
    await expect(creditGamingAchievement(context(), payload())).rejects.toBeInstanceOf(
      ActionNotAllowedError
    );
    expect((await getOnlineAccount(context())).coins).toBe(2147481648);
    expect(
      await db
        .selectFrom('online_achievement_reward')
        .selectAll()
        .where('person_id', '=', credentials.personId)
        .execute()
    ).toEqual([]);
    await db
      .updateTable('online_rating')
      .set({ coins: 2147481647 })
      .where('person_id', '=', credentials.personId)
      .execute();
    expect((await creditGamingAchievement(context(), payload())).account.coins).toBe(2147483647);
  });
});
