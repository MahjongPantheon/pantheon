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

import { sql, type Selectable } from 'kysely';
import type {
  OnlineMessage,
  DeliverTournamentPrizePayload,
  OnlineMessageRequest,
  OnlineMessagesPayload,
  OnlineMessagesResponse,
  SendOnlineMessagePayload,
} from 'tsclients/proto/frey.pb';
import { messageExpirationDays, messagePreview } from '../../../Common/messageContent';
import type { Context } from '../context';
import type { Database } from '../database/schema';
import { verifyHash } from '../helpers/auth';
import { ActionNotAllowedError, DataMalformedError, NotFoundError } from '../helpers/errors';
import { me } from './auth';

const pageSize = 30;
const dayMs = 24 * 60 * 60 * 1000;
// Deadlines apply even if the next cron run is delayed.
const activeMessage = sql<boolean>`(online_message.expires_at is null or online_message.expires_at > statement_timestamp())`;

function message(
  row: Selectable<Database['online_message']>,
  read = false,
  claimed = false
): OnlineMessage {
  return {
    id: row.id,
    subject: row.subject,
    body: row.body,
    sentAt: row.sent_at.toISOString(),
    expiresAt: row.expires_at?.toISOString() ?? '',
    resources: row.resources,
    recipientCount: row.recipient_count,
    read,
    claimed,
    preview: messagePreview(row.body),
  };
}

async function superadmin(context: Context) {
  if (!context.personId || !context.authToken)
    throw new ActionNotAllowedError('Superadmin credentials required');
  const person = await context.db
    .selectFrom('person')
    .select(['auth_hash', 'is_superadmin', 'disabled'])
    .where('id', '=', context.personId)
    .executeTakeFirst();
  if (!person || person.is_superadmin !== 1 || person.disabled)
    throw new ActionNotAllowedError('Superadmin credentials required');
  await verifyHash(context.authToken, person.auth_hash);
  return context.personId;
}

function cursor(payload: OnlineMessagesPayload) {
  if (!Number.isInteger(payload.beforeId) || payload.beforeId < 0)
    throw new DataMalformedError('Invalid message cursor');
  return payload.beforeId || 2147483647;
}
function messageId(payload: OnlineMessageRequest) {
  if (!Number.isInteger(payload.messageId) || payload.messageId <= 0)
    throw new DataMalformedError('Invalid message ID');
  return payload.messageId;
}

export async function sendOnlineMessage(
  context: Context,
  payload: SendOnlineMessagePayload
): Promise<OnlineMessage> {
  const senderId = await superadmin(context);
  const subject = payload.subject.trim();
  const body = payload.body.trim();
  const resources = payload.resources;
  const days = payload.expiresInDays;
  if (days !== 0 && !messageExpirationDays.includes(days))
    throw new DataMalformedError('Invalid message expiration');
  if (
    !/^[a-zA-Z0-9_-]{16,80}$/.test(payload.requestId) ||
    !subject ||
    subject.length > 160 ||
    !body ||
    body.length > 32000 ||
    !resources ||
    [resources.coins, resources.gems, resources.silverTickets, resources.goldTickets].some(
      (value) => !Number.isInteger(value) || value < 0 || value > 1000000
    )
  )
    throw new DataMalformedError(
      'Provide a subject, message and nonnegative gift amounts up to 1000000'
    );
  return context.db.transaction().execute(async (db) => {
    const inserted = await db
      .insertInto('online_message')
      .values({
        request_id: payload.requestId,
        sender_id: senderId,
        subject,
        body,
        expires_at: days ? sql<Date>`now() + ${days} * interval '24 hours'` : null,
        resources: JSON.stringify(resources),
      })
      .onConflict((conflict) => conflict.column('request_id').doNothing())
      .returningAll()
      .executeTakeFirst();
    if (!inserted) {
      const previous = await db
        .selectFrom('online_message')
        .selectAll()
        .where('request_id', '=', payload.requestId)
        .executeTakeFirstOrThrow();
      if (
        previous.sender_id !== senderId ||
        previous.subject !== subject ||
        previous.body !== body ||
        (previous.expires_at?.getTime() ?? 0) !==
          (days ? previous.sent_at.getTime() + days * dayMs : 0) ||
        (['coins', 'gems', 'silverTickets', 'goldTickets'] as const).some(
          (key) => previous.resources[key] !== resources[key]
        )
      )
        throw new DataMalformedError('This send request was already used for another message');
      return message(previous);
    }
    // A wallet is created on first authenticated Skadi account load. Offline-only
    // people and future accounts never receive this broadcast or its gifts.
    const delivered = await db
      .insertInto('online_message_recipient')
      .columns(['message_id', 'person_id'])
      .expression(
        db
          .selectFrom('online_rating')
          .innerJoin('person', 'person.id', 'online_rating.person_id')
          .select([sql<number>`${inserted.id}`.as('message_id'), 'person.id as person_id'])
          .where('person.disabled', '=', 0)
          .where((eb) =>
            eb.not(
              eb.exists(
                eb
                  .selectFrom('tournament_bot')
                  .select('person_id')
                  .whereRef('tournament_bot.person_id', '=', 'person.id')
              )
            )
          )
      )
      .executeTakeFirst();
    const updated = await db
      .updateTable('online_message')
      .set({ recipient_count: Number(delivered.numInsertedOrUpdatedRows) })
      .where('id', '=', inserted.id)
      .returningAll()
      .executeTakeFirstOrThrow();
    return message(updated);
  });
}

export async function getSentOnlineMessages(
  context: Context,
  payload: OnlineMessagesPayload
): Promise<OnlineMessagesResponse> {
  await superadmin(context);
  const rows = await context.db
    .selectFrom('online_message')
    .selectAll()
    .where('id', '<', cursor(payload))
    .orderBy('id', 'desc')
    .limit(pageSize + 1)
    .execute();
  return {
    messages: rows.slice(0, pageSize).map((row) => message(row)),
    nextBeforeId: rows.length > pageSize ? rows[pageSize - 1].id : 0,
  };
}

export async function getOnlineUnreadCount(context: Context) {
  const { personId } = await me(context.db, context.redisClient, context);
  const result = await context.db
    .selectFrom('online_message_recipient')
    .innerJoin('online_message', 'online_message.id', 'online_message_recipient.message_id')
    .select((eb) => eb.fn.countAll<string>().as('count'))
    .where(activeMessage)
    .where('person_id', '=', personId)
    .where('read', '=', false)
    .executeTakeFirstOrThrow();
  return { count: Number(result.count) };
}

export async function getOnlineMessages(
  context: Context,
  payload: OnlineMessagesPayload
): Promise<OnlineMessagesResponse> {
  const { personId } = await me(context.db, context.redisClient, context);
  const rows = await context.db
    .selectFrom('online_message_recipient')
    .innerJoin('online_message', 'online_message.id', 'online_message_recipient.message_id')
    .selectAll('online_message')
    .select(['read', 'claimed'])
    .where(activeMessage)
    .where('person_id', '=', personId)
    .where('id', '<', cursor(payload))
    .orderBy('id', 'desc')
    .limit(pageSize + 1)
    .execute();
  return {
    messages: rows
      .slice(0, pageSize)
      .map((row) => ({ ...message(row, row.read, row.claimed), body: '', recipientCount: 0 })),
    nextBeforeId: rows.length > pageSize ? rows[pageSize - 1].id : 0,
  };
}

export async function openOnlineMessage(
  context: Context,
  payload: OnlineMessageRequest
): Promise<OnlineMessage> {
  const { personId } = await me(context.db, context.redisClient, context);
  const id = messageId(payload);
  return context.db.transaction().execute(async (db) => {
    const delivery = await db
      .updateTable('online_message_recipient')
      .set({ read: true })
      .where('person_id', '=', personId)
      .where('message_id', '=', id)
      .returningAll()
      .executeTakeFirst();
    if (!delivery) throw new NotFoundError('Message not found');
    const row = await db
      .selectFrom('online_message')
      .selectAll()
      .where('id', '=', id)
      .where(activeMessage)
      .executeTakeFirst();
    if (!row) throw new NotFoundError('Message not found');
    return { ...message(row, true, delivery.claimed), recipientCount: 0 };
  });
}

export async function claimOnlineMessage(
  context: Context,
  payload: OnlineMessageRequest
): Promise<OnlineMessage> {
  const { personId } = await me(context.db, context.redisClient, context);
  const id = messageId(payload);
  return context.db.transaction().execute(async (db) => {
    // Lock the delivery and the same wallet row used by purchases, games and refills.
    // Both the full gift and its receipt commit together, including after retries.
    let row = await db
      .selectFrom('online_message_recipient')
      .innerJoin('online_message', 'online_message.id', 'online_message_recipient.message_id')
      .selectAll('online_message')
      .select(['read', 'claimed'])
      .where(activeMessage)
      .where('person_id', '=', personId)
      .where('id', '=', id)
      .forUpdate('online_message_recipient')
      .executeTakeFirst();
    if (!row) throw new NotFoundError('Message not found');
    if (!row.claimed) {
      const wallet = await db
        .selectFrom('online_rating')
        .selectAll()
        .where('person_id', '=', personId)
        .forUpdate()
        .executeTakeFirstOrThrow();
      const balances = {
        coins: wallet.coins + row.resources.coins,
        gems: wallet.gems + row.resources.gems,
        silver_tickets: wallet.silver_tickets + row.resources.silverTickets,
        gold_tickets: wallet.gold_tickets + row.resources.goldTickets,
      };
      if (Object.values(balances).some((value) => value > 2147483647))
        throw new ActionNotAllowedError('Balance limit exceeded');
      await db
        .updateTable('online_rating')
        .set(balances)
        .where('person_id', '=', personId)
        .execute();
      // Check the deadline again after waiting for both locks. A late claim
      // rolls back the wallet update together with the delivery receipt.
      const receipt = await db
        .updateTable('online_message_recipient')
        .set({ claimed: true, read: true })
        .where('person_id', '=', personId)
        .where('message_id', '=', id)
        .where(
          'message_id',
          'in',
          db.selectFrom('online_message').select('id').where(activeMessage)
        )
        .executeTakeFirst();
      if (!receipt.numUpdatedRows) throw new NotFoundError('Message not found');
      if (row.expires_after_claim_days === 7) {
        const retained = await db
          .updateTable('online_message')
          .set({ expires_at: sql<Date>`statement_timestamp() + interval '7 days'` })
          .where('id', '=', id)
          .returningAll()
          .executeTakeFirstOrThrow();
        row = { ...row, ...retained };
      }
    }
    return { ...message(row, true, true), recipientCount: 0 };
  });
}

/** Mimir owns the frozen final standings; only the internal service credential can deliver. */
export async function deliverTournamentPrize(
  context: Context,
  payload: DeliverTournamentPrizePayload
) {
  if (!context.isInternalQuery) throw new ActionNotAllowedError('Internal query required');
  const resources = payload.resources;
  if (
    !Number.isSafeInteger(payload.eventId) ||
    payload.eventId <= 0 ||
    !Number.isSafeInteger(payload.personId) ||
    payload.personId <= 0 ||
    ![1, 2, 3].includes(payload.place) ||
    !payload.eventTitle.trim() ||
    !resources ||
    [resources.coins, resources.gems, resources.silverTickets, resources.goldTickets].some(
      (value) => !Number.isInteger(value) || value < 0 || value > 1000000
    )
  )
    throw new DataMalformedError('Invalid tournament prize');
  const requestId = `tournament-prize-${payload.eventId}-${payload.place}`;
  const subject = `${payload.eventTitle} · ${payload.place}`.slice(0, 160);
  const body = `You finished in place ${payload.place}. Your tournament prize is attached. You can claim it whenever you are ready.`;
  return context.db.transaction().execute(async (db) => {
    const person = await db
      .selectFrom('person')
      .select('id')
      .where('id', '=', payload.personId)
      .executeTakeFirst();
    if (!person) throw new NotFoundError('Prize recipient not found');
    const bot = await db
      .selectFrom('tournament_bot')
      .select('person_id')
      .where('person_id', '=', payload.personId)
      .executeTakeFirst();
    if (bot) throw new DataMalformedError('Bot accounts cannot receive tournament prizes');
    const inserted = await db
      .insertInto('online_message')
      .values({
        request_id: requestId,
        sender_id: null,
        prize_recipient_id: payload.personId,
        subject,
        body,
        expires_at: null,
        expires_after_claim_days: 7,
        resources: JSON.stringify(resources),
      })
      .onConflict((conflict) => conflict.column('request_id').doNothing())
      .returningAll()
      .executeTakeFirst();
    if (!inserted) {
      const previous = await db
        .selectFrom('online_message')
        .selectAll()
        .where('request_id', '=', requestId)
        .executeTakeFirstOrThrow();
      if (
        previous.prize_recipient_id !== payload.personId ||
        previous.subject !== subject ||
        previous.body !== body ||
        (['coins', 'gems', 'silverTickets', 'goldTickets'] as const).some(
          (key) => previous.resources[key] !== resources[key]
        )
      )
        throw new DataMalformedError('This tournament place already has a different prize');
      return { success: true };
    }
    await db
      .insertInto('online_rating')
      .values({ person_id: payload.personId, points: 0, rank: 'NOVICE' })
      .onConflict((conflict) => conflict.column('person_id').doNothing())
      .execute();
    await db
      .insertInto('online_message_recipient')
      .values({ message_id: inserted.id, person_id: payload.personId })
      .execute();
    await db
      .updateTable('online_message')
      .set({ recipient_count: 1 })
      .where('id', '=', inserted.id)
      .execute();
    return { success: true };
  });
}
