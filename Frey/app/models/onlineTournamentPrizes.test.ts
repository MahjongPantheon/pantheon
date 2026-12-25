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

import { randomInt } from 'node:crypto';
import { sql } from 'kysely';
import type { DeliverTournamentPrizePayload } from 'tsclients/proto/frey.pb';
import type { Context } from '../context';
import { createDbConstructor } from '../database/db';
import { expireOnlineMessages } from '../database/actions/expireOnlineMessages';
import { env } from '../helpers/env';
import { RedisClientMock } from '../helpers/cache/RedisClient';
import { ActionNotAllowedError, DataMalformedError, NotFoundError } from '../helpers/errors';
import { createUser, makeFreyClient, makeUniqueEmail } from '../tests/helpers';
import { getOnlineAccount } from './onlineCoins';
import {
  claimOnlineMessage,
  deliverTournamentPrize,
  getOnlineMessages,
  openOnlineMessage,
} from './onlineMessages';

describe('Tournament prize delivery and one-time claims', () => {
  const db = createDbConstructor(true)();
  const people: Array<{ personId: number; authToken: string }> = [];
  let eventId: number;
  const context = (index = 0): Context => ({
    db,
    redisClient: new RedisClientMock(),
    locale: 'en',
    currentEventId: null,
    isInternalQuery: false,
    ...people[index],
  });
  const internal = (): Context => ({
    ...context(),
    personId: null,
    authToken: null,
    isInternalQuery: true,
  });
  const payload = (
    values: Partial<DeliverTournamentPrizePayload> = {}
  ): DeliverTournamentPrizePayload => ({
    eventId,
    place: 1,
    personId: people[0].personId,
    eventTitle: 'Tournament',
    resources: { coins: 120, gems: 8, silverTickets: 2, goldTickets: 1 },
    ...values,
  });
  const stored = () =>
    db
      .selectFrom('online_message')
      .selectAll()
      .where('request_id', '=', `tournament-prize-${eventId}-1`)
      .executeTakeFirstOrThrow();
  beforeAll(async () => {
    for (let i = 0; i < 2; i++) people.push(await createUser(makeFreyClient(), makeUniqueEmail()));
  });
  beforeEach(async () => {
    eventId = randomInt(10000000, 2000000000);
    for (const person of people) {
      await db.deleteFrom('online_rating').where('person_id', '=', person.personId).execute();
    }
    await getOnlineAccount(context());
  });
  afterEach(async () => {
    await db
      .deleteFrom('online_message')
      .where('request_id', 'like', `tournament-prize-${eventId}-%`)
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

  it('delivers once to the intended player and credits all resources once under concurrent claims', async () => {
    const request = payload();
    await Promise.all(Array.from({ length: 5 }, () => deliverTournamentPrize(internal(), request)));
    const row = await stored();
    expect(row.expires_at).toBeNull();
    expect(row.recipient_count).toBe(1);
    expect((await getOnlineMessages(context(1), { beforeId: 0 })).messages).toEqual([]);
    await expect(claimOnlineMessage(context(1), { messageId: row.id })).rejects.toBeInstanceOf(
      NotFoundError
    );
    const wallet = await db
      .selectFrom('online_rating')
      .selectAll()
      .where('person_id', '=', people[0].personId)
      .executeTakeFirstOrThrow();
    const claimed = await Promise.all(
      Array.from({ length: 6 }, () => claimOnlineMessage(context(), { messageId: row.id }))
    );
    expect(claimed.every((message) => message.claimed)).toBe(true);
    const current = await db
      .selectFrom('online_rating')
      .selectAll()
      .where('person_id', '=', people[0].personId)
      .executeTakeFirstOrThrow();
    expect([
      current.coins - wallet.coins,
      current.gems - wallet.gems,
      current.silver_tickets - wallet.silver_tickets,
      current.gold_tickets - wallet.gold_tickets,
    ]).toEqual([120, 8, 2, 1]);
    const expiry = (await stored()).expires_at!;
    expect(expiry.getTime() - Date.now()).toBeGreaterThan(7 * 86400000 - 10000);
    expect(expiry.getTime() - Date.now()).toBeLessThanOrEqual(7 * 86400000);
    await deliverTournamentPrize(internal(), request);
    await claimOnlineMessage(context(), { messageId: row.id });
    expect((await stored()).expires_at).toEqual(expiry);
  });

  it('keeps unclaimed prizes indefinitely and never redelivers after claimed messages expire', async () => {
    await deliverTournamentPrize(internal(), payload());
    const row = await stored();
    await db
      .updateTable('online_message')
      .set({ sent_at: sql<Date>`now() - interval '100 days'` })
      .where('id', '=', row.id)
      .execute();
    expect((await openOnlineMessage(context(), { messageId: row.id })).expiresAt).toBe('');
    await claimOnlineMessage(context(), { messageId: row.id });
    await db
      .updateTable('online_message')
      .set({ expires_at: sql<Date>`now() - interval '1 second'` })
      .where('id', '=', row.id)
      .execute();
    expect((await getOnlineMessages(context(), { beforeId: 0 })).messages).toEqual([]);
    await expect(claimOnlineMessage(context(), { messageId: row.id })).rejects.toBeInstanceOf(
      NotFoundError
    );
    await expireOnlineMessages(db);
    await deliverTournamentPrize(internal(), payload());
    expect(
      await db
        .selectFrom('online_message_recipient')
        .selectAll()
        .where('message_id', '=', row.id)
        .execute()
    ).toEqual([]);
    expect((await stored()).id).toBe(row.id);
  });

  it('accepts an authenticated service delivery through the generated RPC', async () => {
    const client = makeFreyClient();
    await client.DeliverTournamentPrize(payload(), {
      headers: { 'X-Internal-Query-Secret': env.internalQuerySecret },
    });
    expect((await stored()).prize_recipient_id).toBe(people[0].personId);
  });

  it('guards the internal endpoint and rejects different awards reusing a tournament place', async () => {
    await expect(deliverTournamentPrize(context(), payload())).rejects.toBeInstanceOf(
      ActionNotAllowedError
    );
    await expect(makeFreyClient().DeliverTournamentPrize(payload())).rejects.toMatchObject({
      code: 'permission_denied',
    });
    await deliverTournamentPrize(internal(), payload());
    await expect(
      deliverTournamentPrize(internal(), payload({ personId: people[1].personId }))
    ).rejects.toBeInstanceOf(DataMalformedError);
    await expect(
      deliverTournamentPrize(
        internal(),
        payload({ resources: { coins: 1, gems: 0, silverTickets: 0, goldTickets: 0 } })
      )
    ).rejects.toBeInstanceOf(DataMalformedError);
    for (const value of [
      { place: 4 },
      { eventId: -1 },
      { personId: 0 },
      { eventTitle: '' },
      { resources: { coins: -1, gems: 0, silverTickets: 0, goldTickets: 0 } },
    ])
      await expect(deliverTournamentPrize(internal(), payload(value))).rejects.toBeInstanceOf(
        DataMalformedError
      );
  });
});
