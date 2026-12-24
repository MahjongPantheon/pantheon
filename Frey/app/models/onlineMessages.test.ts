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
import { sql } from 'kysely';
import { OnlineMessageResources, type SendOnlineMessagePayload } from 'tsclients/proto/frey.pb';
import { messageContent, messageImageUrl, messagePreview } from '../../../Common/messageContent';
import type { Context } from '../context';
import { expireOnlineMessages } from '../database/actions/expireOnlineMessages';
import { createDbConstructor } from '../database/db';
import { RedisClientMock } from '../helpers/cache/RedisClient';
import { ActionNotAllowedError, DataMalformedError, NotFoundError } from '../helpers/errors';
import { createUser, getAdminCreds, makeFreyClient, makeUniqueEmail } from '../tests/helpers';
import { getOnlineAccount } from './onlineCoins';
import { buyOnlineShopItem } from './onlineShop';
import {
  claimOnlineMessage,
  getOnlineMessages,
  getOnlineUnreadCount,
  getSentOnlineMessages,
  openOnlineMessage,
  sendOnlineMessage,
} from './onlineMessages';

describe('Skadi system messages and atomic gifts', () => {
  const db = createDbConstructor(true)();
  const people: Array<{ personId: number; authToken: string }> = [];
  let admin: Context;
  const context = (index = 0): Context => ({
    db,
    redisClient: new RedisClientMock(),
    locale: 'en',
    currentEventId: null,
    isInternalQuery: false,
    ...people[index],
  });
  const headers = () => ({
    'x-current-person-id': String(people[0].personId),
    'x-auth-token': people[0].authToken,
  });
  const draft = (values: Partial<SendOnlineMessagePayload> = {}): SendOnlineMessagePayload => ({
    requestId: 'messages-test-' + randomUUID(),
    expiresInDays: 0,
    subject: 'Café news',
    body: '**Hello** *players* __today__\n![A picture](https://example.com/image.png)',
    resources: { coins: 120, gems: 8, silverTickets: 2, goldTickets: 1 },
    ...values,
  });
  beforeAll(async () => {
    for (let index = 0; index < 3; index++)
      people.push(await createUser(makeFreyClient(), makeUniqueEmail()));
    const credentials = await getAdminCreds();
    admin = { ...context(), personId: credentials.id, authToken: credentials.hash };
  });
  beforeEach(async () => {
    for (const person of people)
      await db.deleteFrom('online_rating').where('person_id', '=', person.personId).execute();
    await getOnlineAccount(context(0));
    await getOnlineAccount(context(1));
    await db
      .updateTable('online_rating')
      .set({ coins: 3000, welcome_completed: true })
      .where(
        'person_id',
        'in',
        people.slice(0, 2).map((person) => person.personId)
      )
      .execute();
  });
  afterEach(async () => {
    await db.deleteFrom('online_message').where('request_id', 'like', 'messages-test-%').execute();
    vi.restoreAllMocks();
  });
  afterAll(async () => {
    await db
      .deleteFrom('person')
      .where(
        'id',
        'in',
        people.map((person) => person.personId)
      )
      .execute();
    await db.destroy();
  });

  it('stores the body once, sends only to existing Skadi wallets, and persists independent read flags', async () => {
    const sent = await sendOnlineMessage(admin, draft());
    expect(sent.expiresAt).toBe('');
    const rows = await db
      .selectFrom('online_message_recipient')
      .selectAll()
      .where('message_id', '=', sent.id)
      .execute();
    expect(rows).toHaveLength(sent.recipientCount);
    expect(rows.some((row) => row.person_id === people[0].personId)).toBe(true);
    expect(rows.some((row) => row.person_id === people[1].personId)).toBe(true);
    expect(rows.some((row) => row.person_id === people[2].personId)).toBe(false);
    expect((await getOnlineMessages(context(), { beforeId: 0 })).messages).toEqual([
      expect.objectContaining({
        id: sent.id,
        body: '',
        read: false,
        claimed: false,
        preview: 'Hello players today A picture',
      }),
    ]);
    expect(await getOnlineUnreadCount(context())).toEqual({ count: 1 });
    const opened = await openOnlineMessage(context(), { messageId: sent.id });
    expect(opened).toMatchObject({ body: sent.body, read: true, claimed: false });
    expect(await getOnlineUnreadCount(context())).toEqual({ count: 0 });
    expect(await getOnlineUnreadCount(context(1))).toEqual({ count: 1 });
    expect((await getOnlineAccount(context())).coins).toBe(3000);
    await getOnlineAccount(context(2));
    expect((await getOnlineMessages(context(2), { beforeId: 0 })).messages).toEqual([]);
    const freshDb = createDbConstructor(true)();
    try {
      expect(await getOnlineUnreadCount({ ...context(), db: freshDb })).toEqual({ count: 0 });
    } finally {
      await freshDb.destroy();
    }
  });

  it('uses the original sending time for every allowed lifetime, including on retries', async () => {
    for (const days of [1, 3, 7, 15, 30]) {
      const payload = draft({ expiresInDays: days });
      const sent = await sendOnlineMessage(admin, payload);
      expect(Date.parse(sent.expiresAt) - Date.parse(sent.sentAt)).toBe(days * 86400000);
      expect(await sendOnlineMessage(admin, payload)).toEqual(sent);
      await expect(
        sendOnlineMessage(admin, { ...payload, expiresInDays: 0 })
      ).rejects.toBeInstanceOf(DataMalformedError);
    }
    for (const days of [-1, 0.5, 2, 31])
      await expect(sendOnlineMessage(admin, draft({ expiresInDays: days }))).rejects.toBeInstanceOf(
        DataMalformedError
      );
  });

  it('blocks expired gifts before cron and cleans only expired deliveries without reversing claims', async () => {
    const permanent = await sendOnlineMessage(admin, draft());
    const future = await sendOnlineMessage(admin, draft({ expiresInDays: 30 }));
    const payload = draft({ expiresInDays: 1 });
    const sent = await sendOnlineMessage(admin, payload);
    const request = { messageId: sent.id };
    expect((await openOnlineMessage(context(), request)).expiresAt).toBe(sent.expiresAt);
    await claimOnlineMessage(context(), request);
    await db
      .updateTable('online_message')
      .set({
        sent_at: sql<Date>`sent_at - interval '48 hours'`,
        expires_at: sql<Date>`expires_at - interval '48 hours'`,
      })
      .where('id', '=', sent.id)
      .execute();

    expect(await getOnlineUnreadCount(context(1))).toEqual({ count: 2 });
    for (const operation of [openOnlineMessage, claimOnlineMessage])
      await expect(operation(context(1), request)).rejects.toBeInstanceOf(NotFoundError);
    const ids = async (player: Context) =>
      (await getOnlineMessages(player, { beforeId: 0 })).messages.map((entry) => entry.id);
    expect(await ids(context(1))).toEqual([future.id, permanent.id]);
    expect((await expireOnlineMessages(db)).numDeletedRows).toBe(BigInt(sent.recipientCount));
    expect((await expireOnlineMessages(db)).numDeletedRows).toBe(0n);
    expect(await ids(context())).toEqual([future.id, permanent.id]);
    expect((await getOnlineAccount(context())).coins).toBe(3120);
    expect((await getOnlineAccount(context(1))).coins).toBe(3000);
    expect((await getSentOnlineMessages(admin, { beforeId: 0 })).messages[0].id).toBe(sent.id);
    expect((await sendOnlineMessage(admin, payload)).id).toBe(sent.id);
    await expect(claimOnlineMessage(context(1), request)).rejects.toBeInstanceOf(NotFoundError);
  });

  it('grants every resource exactly once under concurrent claims and lost-response retries, independently per player', async () => {
    const sent = await sendOnlineMessage(admin, draft());
    const result = await Promise.all(
      Array.from({ length: 5 }, () => claimOnlineMessage(context(), { messageId: sent.id }))
    );
    expect(result.every((item) => item.claimed && item.read)).toBe(true);
    await claimOnlineMessage(context(), { messageId: sent.id });
    expect(await getOnlineAccount(context())).toMatchObject({
      coins: 3120,
      silverTickets: 2,
      goldTickets: 1,
    });
    expect(
      await db
        .selectFrom('online_rating')
        .select('gems')
        .where('person_id', '=', people[0].personId)
        .executeTakeFirstOrThrow()
    ).toEqual({ gems: 8 });
    expect((await openOnlineMessage(context(1), { messageId: sent.id })).claimed).toBe(false);
    await claimOnlineMessage(context(1), { messageId: sent.id });
    expect((await getOnlineAccount(context(1))).coins).toBe(3120);
  });

  it('excludes disabled Skadi accounts and tournament filler identities from broadcasts', async () => {
    await db
      .updateTable('person')
      .set({ disabled: 1 })
      .where('id', '=', people[1].personId)
      .execute();
    try {
      const sent = await sendOnlineMessage(admin, draft());
      expect((await getOnlineMessages(context(1), { beforeId: 0 })).messages).toEqual([]);
      const botDeliveries = await db
        .selectFrom('online_message_recipient')
        .innerJoin(
          'tournament_bot',
          'tournament_bot.person_id',
          'online_message_recipient.person_id'
        )
        .select('online_message_recipient.person_id')
        .where('message_id', '=', sent.id)
        .execute();
      expect(botDeliveries).toEqual([]);
    } finally {
      await db
        .updateTable('person')
        .set({ disabled: 0 })
        .where('id', '=', people[1].personId)
        .execute();
    }
  });

  it('serializes gifts with shop spending without losing either balance update', async () => {
    const sent = await sendOnlineMessage(admin, draft());
    await db
      .updateTable('online_rating')
      .set({ gems: 5 })
      .where('person_id', '=', people[0].personId)
      .execute();
    await Promise.all([
      claimOnlineMessage(context(), { messageId: sent.id }),
      buyOnlineShopItem(context(), { itemId: 'stick:fish' }),
    ]);
    const wallet = await db
      .selectFrom('online_rating')
      .selectAll()
      .where('person_id', '=', people[0].personId)
      .executeTakeFirstOrThrow();
    expect(wallet.gems).toBe(8);
    expect(wallet.coins).toBe(3120);
    expect(wallet.owned_shop_items).toContain('stick:fish');
  });

  it('rolls back all resources and the claim receipt when any balance cannot accept the gift', async () => {
    const sent = await sendOnlineMessage(admin, draft());
    await db
      .updateTable('online_rating')
      .set({ gems: 2147483647 })
      .where('person_id', '=', people[0].personId)
      .execute();
    await expect(claimOnlineMessage(context(), { messageId: sent.id })).rejects.toBeInstanceOf(
      ActionNotAllowedError
    );
    expect((await getOnlineAccount(context())).coins).toBe(3000);
    expect((await openOnlineMessage(context(), { messageId: sent.id })).claimed).toBe(false);
    await db
      .updateTable('online_rating')
      .set({ gems: 0 })
      .where('person_id', '=', people[0].personId)
      .execute();
    expect((await claimOnlineMessage(context(), { messageId: sent.id })).claimed).toBe(true);
  });

  it('deduplicates concurrent broadcasts and validates retry content', async () => {
    const payload = draft();
    const results = await Promise.all([
      sendOnlineMessage(admin, payload),
      sendOnlineMessage(admin, payload),
    ]);
    expect(results[0]).toEqual(results[1]);
    await expect(sendOnlineMessage(admin, { ...payload, body: 'Changed' })).rejects.toBeInstanceOf(
      DataMalformedError
    );
    expect((await getOnlineMessages(context(), { beforeId: 0 })).messages).toHaveLength(1);
    expect((await getSentOnlineMessages(admin, { beforeId: 0 })).messages[0]).toMatchObject({
      body: payload.body,
    });
  });

  it('rejects unauthorized send/history and other players or unknown message access, including internal callers', async () => {
    const sent = await sendOnlineMessage(admin, draft());
    for (const operation of [openOnlineMessage, claimOnlineMessage]) {
      await expect(operation(context(2), { messageId: sent.id })).rejects.toBeInstanceOf(
        NotFoundError
      );
      await expect(operation(context(), { messageId: -1 })).rejects.toBeInstanceOf(
        DataMalformedError
      );
      await expect(
        operation(
          { ...context(), personId: null, authToken: null, isInternalQuery: true },
          { messageId: sent.id }
        )
      ).rejects.toBeInstanceOf(ActionNotAllowedError);
    }
    await expect(sendOnlineMessage(context(), draft())).rejects.toBeInstanceOf(
      ActionNotAllowedError
    );
    await expect(getSentOnlineMessages(context(), { beforeId: 0 })).rejects.toBeInstanceOf(
      ActionNotAllowedError
    );
    await expect(sendOnlineMessage({ ...admin, authToken: '' }, draft())).rejects.toBeInstanceOf(
      ActionNotAllowedError
    );
    await expect(
      sendOnlineMessage({ ...admin, authToken: 'invalid' }, draft())
    ).rejects.toMatchObject({ code: 'invalid_argument' });
    await expect(
      getOnlineMessages({ ...context(), authToken: null }, { beforeId: 0 })
    ).rejects.toBeInstanceOf(ActionNotAllowedError);
    await expect(getOnlineUnreadCount({ ...context(), authToken: null })).rejects.toBeInstanceOf(
      ActionNotAllowedError
    );
    await expect(getOnlineMessages(context(), { beforeId: -1 })).rejects.toBeInstanceOf(
      DataMalformedError
    );
  });

  it('supports empty gifts and rejects invalid subjects, bodies, amounts and request IDs', async () => {
    for (const values of [
      { subject: ' ' },
      { subject: 'x'.repeat(161) },
      { body: '' },
      { body: 'x'.repeat(32001) },
      { requestId: '' },
      { resources: { coins: -1, gems: 0, silverTickets: 0, goldTickets: 0 } },
      { resources: { coins: 0, gems: 0.1, silverTickets: 0, goldTickets: 0 } },
      { resources: { coins: 1000001, gems: 0, silverTickets: 0, goldTickets: 0 } },
    ])
      await expect(sendOnlineMessage(admin, draft(values))).rejects.toBeInstanceOf(
        DataMalformedError
      );
    const sent = await sendOnlineMessage(
      admin,
      draft({ resources: OnlineMessageResources.initialize() })
    );
    expect((await claimOnlineMessage(context(), { messageId: sent.id })).claimed).toBe(true);
    expect((await getOnlineAccount(context())).coins).toBe(3000);
  });

  it('paginates without duplicating messages and exposes the real authenticated Twirp flow', async () => {
    for (let index = 0; index < 31; index++)
      await sendOnlineMessage(admin, draft({ subject: 'Message ' + index }));
    const client = makeFreyClient();
    const page = await client.GetOnlineMessages({ beforeId: 0 }, { headers: headers() });
    expect(page.messages).toHaveLength(30);
    const older = await getOnlineMessages(context(), { beforeId: page.nextBeforeId });
    expect(older.messages).toHaveLength(1);
    expect(older.nextBeforeId).toBe(0);
    expect(older.messages[0].id).toBeLessThan(page.messages.at(-1)!.id);
    expect((await client.GetOnlineUnreadCount({}, { headers: headers() })).count).toBe(31);
    await client.OpenOnlineMessage({ messageId: older.messages[0].id }, { headers: headers() });
    expect(
      (await client.ClaimOnlineMessage({ messageId: older.messages[0].id }, { headers: headers() }))
        .claimed
    ).toBe(true);
    expect((await client.GetOnlineUnreadCount({}, { headers: headers() })).count).toBe(30);
    await expect(client.SendOnlineMessage(draft(), { headers: headers() })).rejects.toMatchObject({
      code: 'permission_denied',
    });
    const adminHeaders = {
      'x-current-person-id': String(admin.personId),
      'x-auth-token': admin.authToken!,
    };
    const delivered = await client.SendOnlineMessage(draft({ expiresInDays: 3 }), {
      headers: adminHeaders,
    });
    expect(Date.parse(delivered.expiresAt) - Date.parse(delivered.sentAt)).toBe(3 * 86400000);
    expect(delivered.recipientCount).toBeGreaterThanOrEqual(2);
    expect(
      (await client.GetSentOnlineMessages({ beforeId: 0 }, { headers: adminHeaders })).nextBeforeId
    ).toBeGreaterThan(0);
  });
});

it('parses supported formatting and images as data, and never enables HTML or unsafe image schemes', () => {
  const blocks = messageContent(
    '**bold *both*** __underlined__\n![alt](https://images.example.com/a.png)\n<script>alert(1)</script>\n![bad](javascript:alert)\n![bad](https://name:password@host/x)'
  );
  expect(blocks[0]).toMatchObject({
    kind: 'text',
    runs: [
      expect.objectContaining({ text: 'bold ', bold: true }),
      expect.objectContaining({ text: 'both', bold: true, italic: true }),
      expect.objectContaining({ text: ' ' }),
      expect.objectContaining({ text: 'underlined', underline: true }),
    ],
  });
  expect(blocks[1]).toEqual({
    kind: 'image',
    source: 'https://images.example.com/a.png',
    alt: 'alt',
  });
  expect(blocks[2]).toMatchObject({
    kind: 'text',
    runs: [expect.objectContaining({ text: '<script>alert(1)</script>' })],
  });
  expect(blocks[3].kind).toBe('text');
  expect(blocks[4].kind).toBe('text');
  expect(messageImageUrl('not a url')).toBe(false);
  expect(messagePreview('a'.repeat(1000))).toHaveLength(180);
});
