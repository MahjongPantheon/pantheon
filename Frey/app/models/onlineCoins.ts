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

import type { Selectable } from 'kysely';
import type { OnlineAccount } from 'tsclients/proto/frey.pb';
import type { Context } from '../context';
import type { Database } from '../database/schema';
import { ActionNotAllowedError } from '../helpers/errors';
import { me } from './auth';
import { welcomeGift } from '../../../Common/welcome';

const REFILL_INTERVAL = 24 * 60 * 60 * 1000;

export function onlineAccount(
  row: Selectable<Database['online_rating']>,
  now: number
): OnlineAccount {
  const nextCoinRefillAt = row.last_coin_refill_at
    ? row.last_coin_refill_at.getTime() + REFILL_INTERVAL
    : 0;
  return {
    rating: { personId: row.person_id, rating: row.points / 1000, rank: row.rank },
    coins: row.coins,
    silverTickets: row.silver_tickets,
    goldTickets: row.gold_tickets,
    welcomeCompleted: row.welcome_completed,
    nextCoinRefillAt,
    canRefillCoins: row.welcome_completed && row.coins === 0 && now >= nextCoinRefillAt,
  };
}

export async function ensureOnlineAccount(context: Context) {
  const { personId } = await me(context.db, context.redisClient, context);
  await context.db
    .insertInto('online_rating')
    .values({ person_id: personId, points: 0, rank: 'NOVICE' })
    .onConflict((conflict) => conflict.column('person_id').doNothing())
    .execute();
  return personId;
}

export async function getOnlineAccount(context: Context): Promise<OnlineAccount> {
  const personId = await ensureOnlineAccount(context);
  const row = await context.db
    .selectFrom('online_rating')
    .selectAll()
    .where('person_id', '=', personId)
    .executeTakeFirstOrThrow();
  return onlineAccount(row, Date.now());
}

/** The gift and its receipt share the wallet lock used by purchases and settlement. */
export async function completeOnlineWelcome(context: Context) {
  const personId = await ensureOnlineAccount(context);
  await context.db.transaction().execute(async (db) => {
    const row = await db
      .selectFrom('online_rating')
      .selectAll()
      .where('person_id', '=', personId)
      .forUpdate()
      .executeTakeFirstOrThrow();
    if (row.welcome_completed) return;
    const coins = row.coins + welcomeGift.coins;
    const silverTickets = row.silver_tickets + welcomeGift.silverTickets;
    if (coins > 2147483647 || silverTickets > 2147483647)
      throw new ActionNotAllowedError('Balance limit exceeded');
    await db
      .updateTable('online_rating')
      .set({ welcome_completed: true, coins, silver_tickets: silverTickets })
      .where('person_id', '=', personId)
      .executeTakeFirstOrThrow();
  });
  return { success: true };
}

export async function refillOnlineCoins(context: Context): Promise<OnlineAccount> {
  const personId = await ensureOnlineAccount(context);
  return context.db.transaction().execute(async (db) => {
    // Settlement and concurrent refill requests share this row lock.
    const row = await db
      .selectFrom('online_rating')
      .selectAll()
      .where('person_id', '=', personId)
      .forUpdate()
      .executeTakeFirstOrThrow();
    const now = Date.now();
    if (!onlineAccount(row, now).canRefillCoins)
      throw new ActionNotAllowedError('Coins must be zero and refills at least 24 hours apart');
    const updated = await db
      .updateTable('online_rating')
      .set({ coins: 1000, last_coin_refill_at: new Date(now) })
      .where('person_id', '=', personId)
      .returningAll()
      .executeTakeFirstOrThrow();
    return onlineAccount(updated, now);
  });
}
