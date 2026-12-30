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
import { getOnlineRatings, recordOnlineSession } from './onlineRatings';
import { claimGamingAccounts } from './gamingMigration';
import { createUser, makeFreyClient, makeUniqueEmail } from '../tests/helpers';
import { ActionNotAllowedError, DataMalformedError } from '../helpers/errors';
import type { RecordOnlineSessionPayload } from 'tsclients/proto/frey.pb';
import { guestIdBoundary } from '../../../Common/guests';

describe('Persistent common-lobby ratings', () => {
  const db = createDbConstructor(true)();
  const prefix = randomUUID();
  let ids: number[];
  const context = (): Context => ({
    db,
    redisClient: new RedisClientMock(),
    locale: 'en',
    authToken: null,
    personId: null,
    currentEventId: null,
    isInternalQuery: true,
  });
  const result = (): RecordOnlineSessionPayload => ({
    matchId: `${prefix}-${randomUUID()}`,
    lobbyId: 0,
    players: ids.map((personId, index) => ({
      personId,
      startingScore: 25000,
      finalScore: [45000, 30000, 15000, 10000][index],
    })),
  });
  beforeAll(async () => {
    const frey = makeFreyClient();
    ids = await Promise.all(
      Array.from({ length: 4 }, async () => (await createUser(frey, makeUniqueEmail())).personId)
    );
  });
  beforeEach(async () => {
    await db.deleteFrom('online_rating').where('person_id', 'in', ids).execute();
    await db
      .insertInto('online_rating')
      .values(
        ids.map((person_id) => ({
          person_id,
          points: 0,
          rank: 'NOVICE' as const,
          coins: 3000,
          welcome_completed: true,
        }))
      )
      .execute();
  });

  it.each(['friendly', 'practice'] as const)(
    'rejects %s matches through both legacy rating and coin settlement endpoints',
    async (mode) => {
      for (const coinsOnly of [false, true])
        await expect(
          recordOnlineSession(context(), { ...result(), [mode]: true }, coinsOnly)
        ).rejects.toBeInstanceOf(DataMalformedError);
      const ratings = await getOnlineRatings(context(), { personIds: ids });
      expect(ratings.ratings.every((rating) => rating.rating === 0)).toBe(true);
      expect(
        (
          await db
            .selectFrom('online_rating')
            .select('coins')
            .where('person_id', 'in', ids)
            .execute()
        ).every((row) => row.coins === 3000)
      ).toBe(true);
    }
  );

  it('settles registered players at their actual place in mixed guest games without creating guest wallets', async () => {
    const data = result();
    const guestId = guestIdBoundary - 1;
    data.players[0].personId = guestId;
    const settled = await recordOnlineSession(context(), data, true);
    expect(settled.changes).toHaveLength(3);
    expect(settled.changes[0]).toMatchObject({
      personId: ids[1],
      place: 2,
      coinsBefore: 3000,
      coinsAfter: 3250,
    });
    expect(settled.changes.some((change) => change.personId === guestId)).toBe(false);
    expect(
      await db
        .selectFrom('online_rating')
        .select('person_id')
        .where('person_id', '=', guestId)
        .execute()
    ).toEqual([]);
    expect(await recordOnlineSession(context(), data, true)).toEqual(settled);
    await expect(
      recordOnlineSession(context(), { ...data, matchId: data.matchId + '-legacy' })
    ).rejects.toBeInstanceOf(DataMalformedError);
  });
  it('awards humans normally and returns virtual bot coins without creating bot wallets', async () => {
    const data = result();
    for (const seat of [0, 2, 3])
      data.players[seat] = {
        ...data.players[seat],
        personId: -1001 - seat,
        bot: { rank: 'ADVANCED', rating: 500.001, coins: 1000 },
      };
    const settled = await recordOnlineSession(context(), data, true);
    expect(settled.changes).toHaveLength(4);
    expect(settled.changes.find((change) => change.personId === ids[1])).toMatchObject({
      place: 2,
      coinsBefore: 3000,
      coinsAfter: 3250,
    });
    expect(settled.changes.find((change) => change.personId === -1001)).toMatchObject({
      place: 1,
      coinsBefore: 1000,
      coinsAfter: 2500,
    });
    expect(settled.changes.find((change) => change.personId === -1003)).toMatchObject({
      coinsAfter: 500,
    });
    expect(
      await db.selectFrom('online_rating').select('person_id').where('person_id', '<', 0).execute()
    ).toEqual([]);
    expect(await db.selectFrom('person').select('id').where('id', '<', 0).execute()).toEqual([]);
    expect(await recordOnlineSession(context(), data, true)).toEqual(settled);
    const conflicting = structuredClone(data);
    conflicting.players[0].bot!.coins = 2000;
    await expect(recordOnlineSession(context(), conflicting, true)).rejects.toBeInstanceOf(
      DataMalformedError
    );
    await expect(
      recordOnlineSession(context(), { ...data, matchId: data.matchId + '-legacy' })
    ).rejects.toBeInstanceOf(DataMalformedError);
  });

  it('rejects bot metadata on a real account or in the guest/practice ID ranges', async () => {
    for (const id of [ids[0], -1, guestIdBoundary - 1]) {
      const data = result();
      data.players[0] = {
        ...data.players[0],
        personId: id,
        bot: { rank: 'NOVICE', rating: 0, coins: 1000 },
      };
      await expect(recordOnlineSession(context(), data, true)).rejects.toBeInstanceOf(
        DataMalformedError
      );
    }
  });

  it('freezes the exact legacy rating for Mimir and continues idempotent coin settlement only', async () => {
    const old = result();
    const original = await recordOnlineSession(context(), old);
    const claimed = await claimGamingAccounts(context(), { personIds: ids, matchId: old.matchId });
    expect(claimed.ratings.find((row) => row.personId === ids[0])?.rating).toBe(35);
    expect(claimed.legacyChanges).toEqual(original.changes);
    const next = result();
    await expect(recordOnlineSession(context(), next)).rejects.toBeInstanceOf(
      ActionNotAllowedError
    );
    const first = await recordOnlineSession(context(), next, true);
    expect(await recordOnlineSession(context(), next, true)).toEqual(first);
    expect(first.changes.map((row) => row.after)).toEqual(original.changes.map((row) => row.after));
    expect(first.changes[0].coinsAfter).toBe(6000);
    expect(await claimGamingAccounts(context(), { personIds: ids })).toMatchObject({
      ratings: claimed.ratings,
    });
    expect(await recordOnlineSession(context(), old)).toEqual(original);
    await expect(
      claimGamingAccounts({ ...context(), isInternalQuery: false }, { personIds: ids })
    ).rejects.toBeInstanceOf(ActionNotAllowedError);
    await expect(
      claimGamingAccounts(context(), { personIds: [ids[0], 2147483647] })
    ).rejects.toBeInstanceOf(DataMalformedError);
  });
  afterAll(async () => {
    await db.deleteFrom('online_rating_session').where('match_id', 'like', `${prefix}%`).execute();
    await db.deleteFrom('person').where('id', 'in', ids).execute();
    await db.destroy();
  });

  it('starts at zero/Novice, applies once across concurrent retries, and survives a fresh cache and DB connection', async () => {
    expect(
      (await getOnlineRatings(context(), { personIds: ids })).ratings.every(
        (rating) => rating.rating === 0 && rating.rank === 'NOVICE'
      )
    ).toBe(true);
    const payload = result();
    const [first, retry] = await Promise.all([
      recordOnlineSession(context(), payload),
      recordOnlineSession(context(), payload),
    ]);
    expect(retry).toEqual(first);
    expect(first.changes.map((change) => change.after)).toEqual([35, 10, 0, 0]);
    expect(first.changes.map((change) => change.coinsBefore)).toEqual([3000, 3000, 3000, 3000]);
    expect(first.changes.map((change) => change.coinsAfter)).toEqual([4500, 3250, 2500, 2250]);
    const freshDb = createDbConstructor(true)();
    try {
      const persisted = await getOnlineRatings({ ...context(), db: freshDb }, { personIds: ids });
      expect(persisted.ratings.find((rating) => rating.personId === ids[0])?.rating).toBe(35);
      const balances = await freshDb
        .selectFrom('online_rating')
        .select(['person_id', 'coins'])
        .where('person_id', 'in', ids)
        .execute();
      expect(ids.map((id) => balances.find((row) => row.person_id === id)?.coins)).toEqual([
        4500, 3250, 2500, 2250,
      ]);
    } finally {
      await freshDb.destroy();
    }
    await expect(
      recordOnlineSession(context(), { ...payload, players: [...payload.players].reverse() })
    ).rejects.toBeInstanceOf(DataMalformedError);
  });

  it('serializes different sessions sharing players and uses initial seats to break score ties', async () => {
    await db
      .updateTable('online_rating')
      .set({ points: 400000, rank: 'ROOKIE' })
      .where('person_id', 'in', ids)
      .execute();
    const first = result();
    first.players.forEach((player) => {
      player.finalScore = player.startingScore;
    });
    await Promise.all([
      recordOnlineSession(context(), first),
      recordOnlineSession(context(), { ...first, matchId: `${prefix}-${randomUUID()}` }),
    ]);
    const ratings = (await getOnlineRatings(context(), { personIds: ids })).ratings;
    expect(ids.map((id) => ratings.find((rating) => rating.personId === id)?.rating)).toEqual([
      430, 410, 400, 380,
    ]);
    const balances = await db
      .selectFrom('online_rating')
      .select(['person_id', 'coins'])
      .where('person_id', 'in', ids)
      .execute();
    expect(ids.map((id) => balances.find((row) => row.person_id === id)?.coins)).toEqual([
      4000, 3000, 3000, 3000,
    ]);
  });

  it('floors coin losses at zero, uses each starting score and only whole hundreds', async () => {
    const payload = result();
    payload.players.forEach((player, index) => {
      player.startingScore = [30000, 25000, 25000, 25000][index];
      player.finalScore = [30199, 24901, 24900, -50000][index];
    });
    const recorded = await recordOnlineSession(context(), payload);
    expect(recorded.changes.map((change) => change.coinsAfter)).toEqual([3505, 3000, 2995, 0]);
    await expect(
      db.updateTable('online_rating').set({ coins: -1 }).where('person_id', '=', ids[0]).execute()
    ).rejects.toThrow();
  });

  it('does not retroactively settle coins when retrying a historical receipt', async () => {
    const payload = result();
    const first = await recordOnlineSession(context(), payload);
    const historical = first.changes.map(
      ({ coinsBefore: _before, coinsAfter: _after, ...change }) => change
    );
    await db
      .updateTable('online_rating_session')
      .set({ changes: JSON.stringify(historical) })
      .where('match_id', '=', payload.matchId)
      .execute();
    await db
      .updateTable('online_rating')
      .set({ coins: 3000 })
      .where('person_id', 'in', ids)
      .execute();
    expect((await recordOnlineSession(context(), payload)).changes).toEqual(historical);
    const balances = await db
      .selectFrom('online_rating')
      .select('coins')
      .where('person_id', 'in', ids)
      .execute();
    expect(balances.every((row) => row.coins === 3000)).toBe(true);
  });

  it('rejects untrusted writes, event sessions, bots and missing people without partial updates', async () => {
    const before = await db
      .selectFrom('online_rating')
      .selectAll()
      .where('person_id', 'in', ids)
      .execute();
    await expect(
      recordOnlineSession({ ...context(), isInternalQuery: false }, result())
    ).rejects.toBeInstanceOf(ActionNotAllowedError);
    await expect(
      recordOnlineSession(context(), { ...result(), lobbyId: 1 })
    ).rejects.toBeInstanceOf(DataMalformedError);
    const invalid = result();
    invalid.players[0].personId = -1;
    await expect(recordOnlineSession(context(), invalid)).rejects.toBeInstanceOf(
      DataMalformedError
    );
    invalid.players[0].personId = 2147483647;
    await expect(recordOnlineSession(context(), invalid)).rejects.toBeInstanceOf(
      DataMalformedError
    );
    expect(
      await db.selectFrom('online_rating').selectAll().where('person_id', 'in', ids).execute()
    ).toEqual(before);
    expect(
      await db
        .selectFrom('online_rating_session')
        .selectAll()
        .where('match_id', '=', invalid.matchId)
        .execute()
    ).toEqual([]);
    await expect(makeFreyClient().RecordOnlineSession(result())).rejects.toMatchObject({
      code: 'permission_denied',
    });
  });
});
