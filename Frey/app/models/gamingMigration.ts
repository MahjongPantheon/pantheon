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
  GamingAccountsClaimPayload,
  GamingAccountsClaimResponse,
} from 'tsclients/proto/frey.pb';
import type { Context } from '../context';
import { ActionNotAllowedError, DataMalformedError } from '../helpers/errors';

/** A frozen snapshot makes lazy migration safe across restarts and overlapping requests. */
export async function claimGamingAccounts(
  context: Context,
  payload: GamingAccountsClaimPayload
): Promise<GamingAccountsClaimResponse> {
  if (!context.isInternalQuery) throw new ActionNotAllowedError('Internal query required');
  const ids = [...new Set(payload.personIds)].sort((a, b) => a - b);
  if (!ids.length || ids.length > 250 || ids.some((id) => !Number.isInteger(id) || id <= 0))
    throw new DataMalformedError('Provide up to 250 positive person IDs');
  return context.db.transaction().execute(async (db) => {
    const people = await db.selectFrom('person').select('id').where('id', 'in', ids).execute();
    if (people.length !== ids.length)
      throw new DataMalformedError('Every player must exist in Frey');
    await db
      .insertInto('online_rating')
      .values(ids.map((person_id) => ({ person_id, points: 0, rank: 'NOVICE' as const })))
      .onConflict((conflict) => conflict.column('person_id').doNothing())
      .execute();
    const rows = await db
      .selectFrom('online_rating')
      .selectAll()
      .where('person_id', 'in', ids)
      .orderBy('person_id')
      .forUpdate()
      .execute();
    await db
      .updateTable('online_rating')
      .set({ gaming_claimed: true })
      .where('person_id', 'in', ids)
      .execute();
    const receipt = payload.matchId
      ? await db
          .selectFrom('online_rating_session')
          .selectAll()
          .where('match_id', '=', payload.matchId)
          .executeTakeFirst()
      : undefined;
    return {
      ratings: rows.map((row) => ({
        personId: row.person_id,
        rating: row.points / 1000,
        rank: row.rank,
      })),
      legacyFingerprint: receipt?.fingerprint,
      legacyChanges: receipt?.changes ?? [],
    };
  });
}
