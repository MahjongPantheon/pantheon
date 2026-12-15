import type { Context } from '../context';
import { createDbConstructor } from '../database/db';
import { RedisClientMock } from '../helpers/cache/RedisClient';
import { ActionNotAllowedError, InvalidInputError } from '../helpers/errors';
import { createUser, makeFreyClient, makeUniqueEmail } from '../tests/helpers';
import { getOnlineAccount, refillOnlineCoins } from './onlineCoins';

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

  it('creates an authenticated account with 3,000 coins and persists independently of Redis', async () => {
    const [account, concurrent] = await Promise.all([
      getOnlineAccount(context()),
      getOnlineAccount(context()),
    ]);
    expect(concurrent).toEqual(account);
    expect(account).toEqual({
      rating: { personId: credentials.personId, rating: 0, rank: 'NOVICE' },
      coins: 3000,
      silverTickets: 0,
      goldTickets: 0,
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
    for (const operation of [getOnlineAccount, refillOnlineCoins]) {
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
    expect(
      await db
        .selectFrom('online_rating')
        .selectAll()
        .where('person_id', '=', credentials.personId)
        .execute()
    ).toEqual([]);
  });

  it('allows exactly one concurrent refill at zero, then enforces the exact 24-hour boundary', async () => {
    const now = Date.now();
    const clock = vi.spyOn(Date, 'now').mockReturnValue(now);
    await getOnlineAccount(context());
    await expect(refillOnlineCoins(context())).rejects.toBeInstanceOf(ActionNotAllowedError);
    await db
      .updateTable('online_rating')
      .set({ coins: 0 })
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
      .set({ coins: 0, points: 123456, rank: 'ROOKIE' })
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
