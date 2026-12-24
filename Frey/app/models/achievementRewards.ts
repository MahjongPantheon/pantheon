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

import type {
  CreditGamingAchievementPayload,
  CreditGamingAchievementResponse,
} from 'tsclients/proto/frey.pb';
import {
  emptyGamingCounters,
  gamingAchievements,
  gamingAchievementReward,
} from '../../../Common/gaming/model';
import type { Context } from '../context';
import { ActionNotAllowedError, InvalidInputError } from '../helpers/errors';
import { onlineAccount } from './onlineCoins';

const achievementIds = new Set(gamingAchievements(emptyGamingCounters()).map((item) => item.id));

/** Mimir owns eligibility; this receipt and the coins commit together in Frey. */
export async function creditGamingAchievement(
  context: Context,
  payload: CreditGamingAchievementPayload
): Promise<CreditGamingAchievementResponse> {
  if (!context.isInternalQuery) throw new ActionNotAllowedError('Internal query required');
  if (
    !Number.isSafeInteger(payload.personId) ||
    payload.personId <= 0 ||
    !achievementIds.has(payload.achievementId)
  )
    throw new InvalidInputError('Provide a player and a known achievement');
  return context.db.transaction().execute(async (db) => {
    const person = await db
      .selectFrom('person')
      .select('id')
      .where('id', '=', payload.personId)
      .executeTakeFirst();
    if (!person) throw new InvalidInputError('Player does not exist');
    await db
      .insertInto('online_rating')
      .values({ person_id: payload.personId, points: 0, rank: 'NOVICE' })
      .onConflict((conflict) => conflict.column('person_id').doNothing())
      .execute();
    let account = await db
      .selectFrom('online_rating')
      .selectAll()
      .where('person_id', '=', payload.personId)
      .forUpdate()
      .executeTakeFirstOrThrow();
    let receipt = await db
      .selectFrom('online_achievement_reward')
      .selectAll()
      .where('person_id', '=', payload.personId)
      .where('achievement_id', '=', payload.achievementId)
      .executeTakeFirst();
    if (!receipt) {
      if (account.coins > 2147483647 - gamingAchievementReward)
        throw new ActionNotAllowedError('Coin balance limit reached');
      account = await db
        .updateTable('online_rating')
        .set({ coins: account.coins + gamingAchievementReward })
        .where('person_id', '=', payload.personId)
        .returningAll()
        .executeTakeFirstOrThrow();
      receipt = await db
        .insertInto('online_achievement_reward')
        .values({ person_id: payload.personId, achievement_id: payload.achievementId })
        .returningAll()
        .executeTakeFirstOrThrow();
    }
    return {
      account: onlineAccount(account, Date.now()),
      claimedAt: receipt.claimed_at.toISOString(),
    };
  });
}
