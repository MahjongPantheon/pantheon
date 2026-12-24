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
import type {
  OnlineCharacterChallenge,
  OnlineCharacterChallengeRequest,
  StartOnlineCharacterChallengePayload,
  FinishOnlineCharacterChallengePayload,
} from 'tsclients/proto/frey.pb';
import type { Context } from '../context';
import type { Database } from '../database/db';
import type { Database as Schema } from '../database/schema';
import { ActionNotAllowedError, DataMalformedError, NotFoundError } from '../helpers/errors';
import { ensureOnlineAccount } from './onlineCoins';

const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
type Challenge = Selectable<Schema['online_character_challenge']>;
export const challengeView = (row: Challenge): OnlineCharacterChallenge => ({
  id: row.id,
  characterId: row.character_id,
  status: row.status,
  matchId: row.match_id ?? '',
  playerScore: row.player_score,
  targetScore: row.target_score,
  awardedGems: row.awarded_gems,
});

export async function currentOnlineChallenge(db: Database, personId: number) {
  const row = await db
    .selectFrom('online_character_challenge')
    .selectAll()
    .where('person_id', '=', personId)
    .where('acknowledged', '=', false)
    .executeTakeFirst();
  return row ? challengeView(row) : undefined;
}

/** Every wallet/challenge writer locks the wallet first, then the challenge. */
async function lockChallenge(db: Database, personId: number, challengeId: string) {
  if (!uuid.test(challengeId)) throw new DataMalformedError('Invalid challenge ID');
  const account = await db
    .selectFrom('online_rating')
    .selectAll()
    .where('person_id', '=', personId)
    .forUpdate()
    .executeTakeFirst();
  const challenge = await db
    .selectFrom('online_character_challenge')
    .selectAll()
    .where('id', '=', challengeId)
    .where('person_id', '=', personId)
    .forUpdate()
    .executeTakeFirst();
  if (!account || !challenge) throw new NotFoundError('Character challenge not found');
  return { account, challenge };
}

export async function declineOnlineChallenge(
  context: Context,
  payload: OnlineCharacterChallengeRequest
) {
  const id = await ensureOnlineAccount(context);
  return context.db.transaction().execute(async (db) => {
    const { account, challenge } = await lockChallenge(db, id, payload.challengeId);
    if (challenge.status === 'DECLINED') return challengeView(challenge);
    if (challenge.status !== 'OFFERED')
      throw new ActionNotAllowedError('Only an unstarted challenge can be declined');
    await db
      .updateTable('online_rating')
      .set({ gems: account.gems + 2 })
      .where('person_id', '=', id)
      .execute();
    return challengeView(
      await db
        .updateTable('online_character_challenge')
        .set({ status: 'DECLINED', awarded_gems: 2 })
        .where('id', '=', challenge.id)
        .returningAll()
        .executeTakeFirstOrThrow()
    );
  });
}

export async function acknowledgeOnlineChallenge(
  context: Context,
  payload: OnlineCharacterChallengeRequest
) {
  const id = await ensureOnlineAccount(context);
  await context.db.transaction().execute(async (db) => {
    const { challenge } = await lockChallenge(db, id, payload.challengeId);
    if (challenge.status === 'OFFERED' || challenge.status === 'PLAYING')
      throw new ActionNotAllowedError('Finish or decline this challenge first');
    await db
      .updateTable('online_character_challenge')
      .set({ acknowledged: true })
      .where('id', '=', challenge.id)
      .execute();
  });
  return { success: true };
}

function internal(context: Context, payload: StartOnlineCharacterChallengePayload) {
  if (!context.isInternalQuery)
    throw new ActionNotAllowedError('Njord owner authentication required');
  if (!Number.isInteger(payload.personId) || payload.personId <= 0 || !uuid.test(payload.matchId))
    throw new DataMalformedError('Invalid challenge owner or match ID');
}

export async function startOnlineChallenge(
  context: Context,
  payload: StartOnlineCharacterChallengePayload
) {
  internal(context, payload);
  return context.db.transaction().execute(async (db) => {
    const { challenge } = await lockChallenge(db, payload.personId, payload.challengeId);
    if (challenge.status === 'PLAYING' && challenge.match_id === payload.matchId)
      return challengeView(challenge);
    if (challenge.status !== 'OFFERED')
      throw new ActionNotAllowedError('Challenge is no longer available');
    return challengeView(
      await db
        .updateTable('online_character_challenge')
        .set({ status: 'PLAYING', match_id: payload.matchId })
        .where('id', '=', challenge.id)
        .returningAll()
        .executeTakeFirstOrThrow()
    );
  });
}

export async function finishOnlineChallenge(
  context: Context,
  payload: FinishOnlineCharacterChallengePayload
) {
  internal(context, payload);
  if (
    ![payload.playerScore, payload.targetScore].every(
      (score) => Number.isInteger(score) && score >= -2_147_483_648 && score <= 2_147_483_647
    )
  )
    throw new DataMalformedError('Invalid challenge scores');
  return context.db.transaction().execute(async (db) => {
    const { account, challenge } = await lockChallenge(db, payload.personId, payload.challengeId);
    if (challenge.match_id !== payload.matchId)
      throw new ActionNotAllowedError('Challenge belongs to another match');
    if (challenge.status === 'WON' || challenge.status === 'LOST') {
      if (
        challenge.player_score !== payload.playerScore ||
        challenge.target_score !== payload.targetScore ||
        challenge.forfeited !== payload.forfeited
      )
        throw new DataMalformedError('Challenge already has a different result');
      return challengeView(challenge);
    }
    if (challenge.status !== 'PLAYING')
      throw new ActionNotAllowedError('Challenge has not started');
    const won = !payload.forfeited && payload.playerScore > payload.targetScore;
    const gems = won ? 0 : 5;
    await db
      .updateTable('online_rating')
      .set({
        gems: account.gems + gems,
        owned_characters:
          won && !account.owned_characters.includes(challenge.character_id)
            ? [...account.owned_characters, challenge.character_id]
            : account.owned_characters,
      })
      .where('person_id', '=', payload.personId)
      .execute();
    return challengeView(
      await db
        .updateTable('online_character_challenge')
        .set({
          status: won ? 'WON' : 'LOST',
          awarded_gems: gems,
          player_score: payload.playerScore,
          target_score: payload.targetScore,
          forfeited: payload.forfeited,
        })
        .where('id', '=', challenge.id)
        .returningAll()
        .executeTakeFirstOrThrow()
    );
  });
}
