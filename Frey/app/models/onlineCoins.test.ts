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
import { completeOnlineWelcome, getOnlineAccount, refillOnlineCoins } from './onlineCoins';

describe('Persistent common-lobby coins and 24-hour refills', () => {
  const db = createDbConstructor(true)();
  let credentials: { personId: number; authToken: string };
  const context = (): Context => ({
    db,
    redisClient: new RedisClientMock(),
    locale: 'en',
    ...credentials,
    currentEventId: null,
    isInternalQuery: false,
  });
  beforeAll(async () => {
    credentials = await createUser(makeFreyClient(), makeUniqueEmail());
  });
  beforeEach(async () => {
    await db.deleteFrom('online_rating').where('person_id', '=', credentials.personId).execute();
  });
  afterEach(() => vi.restoreAllMocks());
  afterAll(async () => {
    await db.deleteFrom('person').where('id', '=', credentials.personId).execute();
    await db.destroy();
  });
  const headers = () => ({
    'x-current-person-id': String(credentials.personId),
    'x-auth-token': credentials.authToken,
  });

  it('starts an unfinished welcome at zero coins without refill eligibility and persists independently of Redis', async () => {
    const [account, concurrent] = await Promise.all([
      getOnlineAccount(context()),
      getOnlineAccount(context()),
    ]);
    expect(concurrent).toEqual(account);
    expect(account).toEqual({
      rating: { personId: credentials.personId, rating: 0, rank: 'NOVICE' },
      coins: 0,
      silverTickets: 0,
      goldTickets: 0,
      welcomeCompleted: false,
      nextCoinRefillAt: 0,
      canRefillCoins: false,
    });
    expect(await makeFreyClient().GetOnlineAccount({}, { headers: headers() })).toEqual(account);
    const freshDb = createDbConstructor(true)();
    try {
      expect(await getOnlineAccount({ ...context(), db: freshDb })).toEqual(account);
    } finally {
      await freshDb.destroy();
    }
  });

  it('requires valid player authentication for reads and refills, even for internal queries', async () => {
    for (const operation of [getOnlineAccount, refillOnlineCoins, completeOnlineWelcome]) {
      await expect(
        operation({ ...context(), personId: null, authToken: null, isInternalQuery: true })
      ).rejects.toBeInstanceOf(ActionNotAllowedError);
      await expect(operation({ ...context(), authToken: 'invalid' })).rejects.toBeInstanceOf(
        InvalidInputError
      );
    }
    await expect(makeFreyClient().RefillOnlineCoins({})).rejects.toMatchObject({
      code: 'permission_denied',
    });
    await expect(makeFreyClient().CompleteOnlineWelcome({})).rejects.toMatchObject({
      code: 'permission_denied',
    });
    expect(
      await db
        .selectFrom('online_rating')
        .selectAll()
        .where('person_id', '=', credentials.personId)
        .execute()
    ).toEqual([]);
  });

  it('grants the welcome gift once across concurrent completion requests, connections and retries', async () => {
    const before = await getOnlineAccount(context());
    expect(before.welcomeCompleted).toBe(false);
    // Both new accounts and existing accounts default to an unfinished welcome.
    await Promise.all([
      makeFreyClient().CompleteOnlineWelcome({}, { headers: headers() }),
      completeOnlineWelcome(context()),
      completeOnlineWelcome(context()),
    ]);
    const freshDb = createDbConstructor(true)();
    try {
      expect(await getOnlineAccount({ ...context(), db: freshDb })).toEqual({
        ...before,
        welcomeCompleted: true,
        coins: 3000,
        silverTickets: 3,
      });
    } finally {
      await freshDb.destroy();
    }
    await completeOnlineWelcome(context());
    expect(await makeFreyClient().GetOnlineAccount({}, { headers: headers() })).toEqual({
      ...before,
      welcomeCompleted: true,
      coins: 3000,
      silverTickets: 3,
    });
  });

  it('cannot refill an unfinished welcome and preserves existing balances when granting the gift', async () => {
    await getOnlineAccount(context());
    await expect(refillOnlineCoins(context())).rejects.toBeInstanceOf(ActionNotAllowedError);
    await db
      .updateTable('online_rating')
      .set({ coins: 1234, silver_tickets: 5, gold_tickets: 2 })
      .where('person_id', '=', credentials.personId)
      .execute();
    await completeOnlineWelcome(context());
    expect(await getOnlineAccount(context())).toMatchObject({
      coins: 4234,
      silverTickets: 8,
      goldTickets: 2,
      welcomeCompleted: true,
    });
  });

  it('rolls back both gift and viewed flag if either resource would overflow', async () => {
    await getOnlineAccount(context());
    for (const balance of [
      { coins: 2147483647, silver_tickets: 0 },
      { coins: 0, silver_tickets: 2147483647 },
    ]) {
      await db
        .updateTable('online_rating')
        .set(balance)
        .where('person_id', '=', credentials.personId)
        .execute();
      await expect(completeOnlineWelcome(context())).rejects.toBeInstanceOf(ActionNotAllowedError);
      expect(await getOnlineAccount(context())).toMatchObject({
        coins: balance.coins,
        silverTickets: balance.silver_tickets,
        welcomeCompleted: false,
      });
    }
  });

  it('allows exactly one concurrent refill at zero, then enforces the exact 24-hour boundary', async () => {
    const now = Date.now();
    const clock = vi.spyOn(Date, 'now').mockReturnValue(now);
    await getOnlineAccount(context());
    await expect(refillOnlineCoins(context())).rejects.toBeInstanceOf(ActionNotAllowedError);
    await db
      .updateTable('online_rating')
      .set({ coins: 0, welcome_completed: true })
      .where('person_id', '=', credentials.personId)
      .execute();
    expect((await getOnlineAccount(context())).canRefillCoins).toBe(true);
    const requests = await Promise.allSettled([
      refillOnlineCoins(context()),
      refillOnlineCoins(context()),
    ]);
    expect(requests.filter((request) => request.status === 'fulfilled')).toHaveLength(1);
    expect(requests.filter((request) => request.status === 'rejected')).toHaveLength(1);
    const account = await getOnlineAccount(context());
    expect(account).toMatchObject({
      coins: 1000,
      nextCoinRefillAt: now + 86_400_000,
      canRefillCoins: false,
    });
    const freshDb = createDbConstructor(true)();
    try {
      expect(await getOnlineAccount({ ...context(), db: freshDb })).toEqual(account);
    } finally {
      await freshDb.destroy();
    }
    await db
      .updateTable('online_rating')
      .set({ coins: 0 })
      .where('person_id', '=', credentials.personId)
      .execute();
    clock.mockReturnValue(now + 86_399_999);
    expect((await getOnlineAccount(context())).canRefillCoins).toBe(false);
    await expect(refillOnlineCoins(context())).rejects.toBeInstanceOf(ActionNotAllowedError);
    clock.mockReturnValue(now + 86_400_000);
    expect((await getOnlineAccount(context())).canRefillCoins).toBe(true);
    expect(await refillOnlineCoins(context())).toMatchObject({
      coins: 1000,
      nextCoinRefillAt: now + 172_800_000,
    });
  });

  it('exposes the authorized refill RPC and leaves rank and rating unchanged', async () => {
    await getOnlineAccount(context());
    await db
      .updateTable('online_rating')
      .set({ coins: 0, welcome_completed: true, points: 123456, rank: 'ROOKIE' })
      .where('person_id', '=', credentials.personId)
      .execute();
    const account = await makeFreyClient().RefillOnlineCoins({}, { headers: headers() });
    expect(account).toMatchObject({
      coins: 1000,
      rating: { rating: 123.456, rank: 'ROOKIE' },
      canRefillCoins: false,
    });
    await expect(
      makeFreyClient().RefillOnlineCoins({}, { headers: headers() })
    ).rejects.toMatchObject({ code: 'permission_denied' });
  });
});
