import type { Selectable } from 'kysely';
import type { OnlineAccount } from 'tsclients/proto/frey.pb';
import type { Context } from '../context';
import type { Database } from '../database/schema';
import { ActionNotAllowedError } from '../helpers/errors';
import { me } from './auth';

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
    nextCoinRefillAt,
    canRefillCoins: row.coins === 0 && now >= nextCoinRefillAt,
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
