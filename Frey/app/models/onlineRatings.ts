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

import {
  OnlineRank,
  type GetOnlineRatingsPayload,
  type GetOnlineRatingsResponse,
  type RecordOnlineSessionPayload,
  type RecordOnlineSessionResponse,
  type OnlineRatingChange,
} from 'tsclients/proto/frey.pb';
import type { Context } from '../context';
import { ActionNotAllowedError, DataMalformedError } from '../helpers/errors';
import { advanceOnlineRating } from './onlineRatingRules';
import { isGuestId } from '../../../Common/guests';
import { onlineSessionFingerprint, validPoolBot } from '../../../Common/gaming/bots';

export async function getOnlineRatings(
  context: Context,
  payload: GetOnlineRatingsPayload
): Promise<GetOnlineRatingsResponse> {
  const ids = [...new Set(payload.personIds)];
  if (ids.length > 250 || ids.some((id) => !Number.isInteger(id) || id <= 0))
    throw new DataMalformedError('Provide up to 250 positive person IDs');
  if (!ids.length) return { ratings: [] };
  const rows = await context.db
    .selectFrom('person')
    .leftJoin('online_rating', 'online_rating.person_id', 'person.id')
    .select(['person.id', 'online_rating.points', 'online_rating.rank'])
    .where('person.id', 'in', ids)
    .execute();
  return {
    ratings: rows.map((row) => ({
      personId: row.id,
      rating: (row.points ?? 0) / 1000,
      rank: row.rank ?? OnlineRank.NOVICE,
    })),
  };
}

export async function recordOnlineSession(
  context: Context,
  payload: RecordOnlineSessionPayload,
  coinsOnly = false
): Promise<RecordOnlineSessionResponse> {
  if (!context.isInternalQuery)
    throw new ActionNotAllowedError('Only Njord may record online results');
  if (payload.friendly || payload.practice)
    throw new DataMalformedError('Unranked matches do not award ratings or coins');
  const { players, matchId, lobbyId } = payload;
  if (
    lobbyId !== 0 ||
    !/^[a-zA-Z0-9_-]{1,128}$/.test(matchId) ||
    players.length !== 4 ||
    !players.some((player) => player.personId > 0) ||
    new Set(players.map((player) => player.personId)).size !== 4 ||
    players.some(
      (player) =>
        !Number.isInteger(player.personId) ||
        (player.bot !== undefined
          ? !(coinsOnly && validPoolBot(player))
          : player.personId <= 0 && !(coinsOnly && isGuestId(player.personId))) ||
        !Number.isInteger(player.startingScore) ||
        player.startingScore <= 0 ||
        !Number.isInteger(player.finalScore)
    )
  )
    throw new DataMalformedError(
      'Provide a completed common-lobby session with four valid participants'
    );
  const fingerprint = onlineSessionFingerprint(payload);
  return context.db.transaction().execute(async (db) => {
    const inserted = await db
      .insertInto('online_rating_session')
      .values({ match_id: matchId, fingerprint, changes: '[]' })
      .onConflict((conflict) => conflict.column('match_id').doNothing())
      .returning('match_id')
      .executeTakeFirst();
    if (!inserted) {
      const previous = await db
        .selectFrom('online_rating_session')
        .selectAll()
        .where('match_id', '=', matchId)
        .executeTakeFirstOrThrow();
      if (previous.fingerprint !== fingerprint)
        throw new DataMalformedError('Session ID already has a different result');
      return { changes: previous.changes };
    }
    const ids = players
      .filter((player) => player.personId > 0)
      .map((player) => player.personId)
      .sort((a, b) => a - b);
    const people = await db.selectFrom('person').select('id').where('id', 'in', ids).execute();
    if (people.length !== ids.length)
      throw new DataMalformedError('Every player must exist in Frey');
    await db
      .insertInto('online_rating')
      .values(ids.map((person_id) => ({ person_id, points: 0, rank: OnlineRank.NOVICE })))
      .onConflict((conflict) => conflict.column('person_id').doNothing())
      .execute();
    const rows = await db
      .selectFrom('online_rating')
      .selectAll()
      .where('person_id', 'in', ids)
      .orderBy('person_id')
      .forUpdate()
      .execute();
    if (!coinsOnly && rows.some((row) => row.gaming_claimed)) {
      throw new ActionNotAllowedError('Common-lobby ratings have moved to Mimir');
    }
    const standings = players
      .map((player, seat) => ({ ...player, seat }))
      .sort((a, b) => b.finalScore - a.finalScore || a.seat - b.seat);
    const changes: OnlineRatingChange[] = [];
    for (const [index, player] of standings.entries()) {
      if (isGuestId(player.personId)) continue;
      const before = player.bot
        ? {
            points: Math.round(player.bot.rating * 1000),
            rank: player.bot.rank,
            coins: player.bot.coins,
          }
        : rows.find((row) => row.person_id === player.personId)!;
      const after = coinsOnly
        ? { points: before.points, rank: before.rank }
        : advanceOnlineRating(
            before.points,
            before.rank,
            player.finalScore - player.startingScore,
            index + 1
          );
      // Scores use whole hundreds. Ignore an incomplete hundred toward zero.
      const coinBonus = Math.trunc((player.finalScore - player.startingScore) / 100) * 5;
      const coins = Math.max(0, before.coins + coinBonus + (index === 0 ? 500 : 0));
      if (!player.bot)
        await db
          .updateTable('online_rating')
          .set({ ...after, coins })
          .where('person_id', '=', player.personId)
          .execute();
      changes.push({
        personId: player.personId,
        before: before.points / 1000,
        after: after.points / 1000,
        rankBefore: before.rank,
        rankAfter: after.rank,
        place: index + 1,
        coinsBefore: before.coins,
        coinsAfter: coins,
      });
    }
    await db
      .updateTable('online_rating_session')
      .set({ changes: JSON.stringify(changes) })
      .where('match_id', '=', matchId)
      .execute();
    return { changes };
  });
}
