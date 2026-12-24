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

import { randomInt, randomUUID } from 'node:crypto';
import type { Selectable } from 'kysely';
import type {
  GetOnlineRatingsPayload,
  GetPlayerCharactersResponse,
  OnlineCharacterCollection,
  OnlineTicketRequest,
  OnlineTicketResult,
  SelectOnlineCharacterPayload,
  SelectOnlineOutfitPayload,
  ContributeOnlineOutfitPayload,
  BuyOnlineMagicToolPayload,
  OnlineMagicToolResult,
} from 'tsclients/proto/frey.pb';
import type { Context } from '../context';
import type { Database } from '../database/schema';
import { ActionNotAllowedError, DataMalformedError } from '../helpers/errors';
import { ensureOnlineAccount, onlineAccount } from './onlineCoins';
import {
  onlineCharacters,
  onlineTicketOffers,
  onlineMagicToolOffers,
} from './onlineCharacterCatalog';
import type { Database as Db } from '../database/db';
import { challengeView, currentOnlineChallenge } from './onlineChallenges';

async function collection(
  db: Db,
  row: Selectable<Database['online_rating']>
): Promise<OnlineCharacterCollection> {
  return {
    characterChallenge: await currentOnlineChallenge(db, row.person_id),
    characters: onlineCharacters,
    ownedCharacterIds: row.owned_characters,
    selectedCharacterId: row.selected_character,
    ticketOffers: onlineTicketOffers,
    gems: row.gems,
    outfitPrice: 20,
    unlockedBondCharacterIds: row.unlocked_bond_characters,
    activeBondCharacterIds: row.active_bond_characters,
    outfitProgress: onlineCharacters.map(({ id }) => ({
      characterId: id,
      spentGems: row.unlocked_bond_characters.includes(id) ? 20 : (row.outfit_gems[id] ?? 0),
    })),
  };
}

export async function getOnlineCharacters(context: Context): Promise<OnlineCharacterCollection> {
  const id = await ensureOnlineAccount(context);
  return collection(
    context.db,
    await context.db
      .selectFrom('online_rating')
      .selectAll()
      .where('person_id', '=', id)
      .executeTakeFirstOrThrow()
  );
}

/** Public cosmetic choices, following the same bounded lookup as online ratings. */
export async function getPlayerCharacters(
  context: Context,
  payload: GetOnlineRatingsPayload
): Promise<GetPlayerCharactersResponse> {
  const ids = [...new Set(payload.personIds)];
  if (ids.length > 250 || ids.some((id) => !Number.isInteger(id) || id <= 0))
    throw new DataMalformedError('Provide up to 250 positive person IDs');
  if (!ids.length) return { players: [] };
  const rows = await context.db
    .selectFrom('person')
    .leftJoin('online_rating', 'online_rating.person_id', 'person.id')
    .select([
      'person.id',
      'online_rating.selected_character',
      'online_rating.active_bond_characters',
      'online_rating.unlocked_bond_characters',
    ])
    .where('person.id', 'in', ids)
    .execute();
  return {
    players: rows.map((row) => ({
      personId: row.id,
      characterId: row.selected_character ?? 'female1',
      bondUnlocked:
        row.unlocked_bond_characters?.includes(row.selected_character ?? 'female1') ?? false,
      bondOutfit:
        row.active_bond_characters?.includes(row.selected_character ?? 'female1') ?? false,
    })),
  };
}

export async function selectOnlineCharacter(
  context: Context,
  payload: SelectOnlineCharacterPayload
): Promise<OnlineCharacterCollection> {
  const id = await ensureOnlineAccount(context);
  return context.db.transaction().execute(async (db) => {
    const row = await db
      .selectFrom('online_rating')
      .selectAll()
      .where('person_id', '=', id)
      .forUpdate()
      .executeTakeFirstOrThrow();
    if (!row.owned_characters.includes(payload.characterId))
      throw new ActionNotAllowedError('Choose a character you own');
    return collection(
      db,
      await db
        .updateTable('online_rating')
        .set({ selected_character: payload.characterId })
        .where('person_id', '=', id)
        .returningAll()
        .executeTakeFirstOrThrow()
    );
  });
}

/** Explicit selections and already-owned unlocks are safe to repeat after a lost response. */
export async function updateOnlineOutfit(
  context: Context,
  payload: SelectOnlineOutfitPayload,
  unlock = false
): Promise<OnlineCharacterCollection> {
  const id = await ensureOnlineAccount(context);
  return context.db.transaction().execute(async (db) => {
    const row = await db
      .selectFrom('online_rating')
      .selectAll()
      .where('person_id', '=', id)
      .forUpdate()
      .executeTakeFirstOrThrow();
    if (
      !onlineCharacters.some((c) => c.id === payload.characterId) ||
      !row.owned_characters.includes(payload.characterId)
    )
      throw new ActionNotAllowedError('Choose a character you own');
    const unlocked = row.unlocked_bond_characters.includes(payload.characterId);
    if (unlock && unlocked) return collection(db, row);
    const remaining = 20 - (row.outfit_gems[payload.characterId] ?? 0);
    if (unlock && row.gems < remaining)
      throw new ActionNotAllowedError('Not enough gems for this outfit');
    if (!unlock && payload.bondOutfit && !unlocked)
      throw new ActionNotAllowedError('Unlock this outfit first');
    const active = row.active_bond_characters.filter((c) => c !== payload.characterId);
    return collection(
      db,
      await db
        .updateTable('online_rating')
        .set(
          unlock
            ? {
                gems: row.gems - remaining,
                outfit_gems: JSON.stringify({ ...row.outfit_gems, [payload.characterId]: 20 }),
                unlocked_bond_characters: [...row.unlocked_bond_characters, payload.characterId],
                active_bond_characters: [...active, payload.characterId],
              }
            : {
                active_bond_characters: payload.bondOutfit
                  ? [...active, payload.characterId]
                  : active,
              }
        )
        .where('person_id', '=', id)
        .returningAll()
        .executeTakeFirstOrThrow()
    );
  });
}

/** Contributions are permanent and share the wallet lock and a retry receipt. */
export async function contributeOnlineOutfit(
  context: Context,
  payload: ContributeOnlineOutfitPayload
): Promise<OnlineCharacterCollection> {
  if (
    !Number.isInteger(payload.amount) ||
    payload.amount < 1 ||
    payload.amount > 20 ||
    !/^[a-zA-Z0-9_-]{16,80}$/.test(payload.requestId)
  )
    throw new DataMalformedError('Provide a positive gem amount and unique request ID');
  const id = await ensureOnlineAccount(context);
  return context.db.transaction().execute(async (db) => {
    const row = await db
      .selectFrom('online_rating')
      .selectAll()
      .where('person_id', '=', id)
      .forUpdate()
      .executeTakeFirstOrThrow();
    const receipt = await db
      .selectFrom('online_outfit_action')
      .selectAll()
      .where('person_id', '=', id)
      .where('request_id', '=', payload.requestId)
      .executeTakeFirst();
    if (receipt) {
      if (receipt.character_id !== payload.characterId || receipt.amount !== payload.amount)
        throw new DataMalformedError('Request ID already used for a different contribution');
      return collection(db, row);
    }
    if (
      !onlineCharacters.some((character) => character.id === payload.characterId) ||
      !row.owned_characters.includes(payload.characterId)
    )
      throw new ActionNotAllowedError('Choose a character you own');
    if (row.unlocked_bond_characters.includes(payload.characterId))
      throw new ActionNotAllowedError('This outfit is already unlocked');
    const spent = (row.outfit_gems[payload.characterId] ?? 0) + payload.amount;
    if (spent > 20 || payload.amount > row.gems)
      throw new ActionNotAllowedError(
        'Contribution exceeds the available gems or outfit requirement'
      );
    const updated = await db
      .updateTable('online_rating')
      .set({
        gems: row.gems - payload.amount,
        outfit_gems: JSON.stringify({ ...row.outfit_gems, [payload.characterId]: spent }),
        ...(spent === 20
          ? {
              unlocked_bond_characters: [...row.unlocked_bond_characters, payload.characterId],
              active_bond_characters: [...row.active_bond_characters, payload.characterId],
            }
          : {}),
      })
      .where('person_id', '=', id)
      .returningAll()
      .executeTakeFirstOrThrow();
    await db
      .insertInto('online_outfit_action')
      .values({
        person_id: id,
        request_id: payload.requestId,
        character_id: payload.characterId,
        amount: payload.amount,
      })
      .execute();
    return collection(db, updated);
  });
}

export async function transactOnlineTicket(
  context: Context,
  payload: OnlineTicketRequest,
  operation: 'buy' | 'spend',
  draw: (maximum: number) => number = randomInt
): Promise<OnlineTicketResult> {
  const offer = onlineTicketOffers.find((item) => item.type === payload.type);
  if (!offer || !/^[a-zA-Z0-9_-]{16,80}$/.test(payload.requestId))
    throw new DataMalformedError('Provide a ticket type and a unique request ID');
  const id = await ensureOnlineAccount(context);
  return context.db.transaction().execute(async (db) => {
    // Coins, refills, settlement, ownership, and tickets all share this account lock.
    let row = await db
      .selectFrom('online_rating')
      .selectAll()
      .where('person_id', '=', id)
      .forUpdate()
      .executeTakeFirstOrThrow();
    const previous = await db
      .selectFrom('online_character_action')
      .selectAll()
      .where('person_id', '=', id)
      .where('request_id', '=', payload.requestId)
      .executeTakeFirst();
    const acquiredCharacterId = previous?.acquired_character ?? undefined;
    let awardedGems = previous?.awarded_gems ?? 0;
    let challengeId = previous?.challenge_id ?? undefined;
    if (previous) {
      if (previous.operation !== operation || previous.ticket_type !== payload.type)
        throw new DataMalformedError('Request ID already used for another ticket operation');
    } else {
      const missing = onlineCharacters.filter((item) => !row.owned_characters.includes(item.id));
      const column = payload.type === 'SILVER' ? 'silver_tickets' : 'gold_tickets';
      if (operation === 'buy') {
        if (row.coins < offer.price)
          throw new ActionNotAllowedError('Not enough coins for this ticket');
        row = await db
          .updateTable('online_rating')
          .set({ coins: row.coins - offer.price, [column]: row[column] + 1 })
          .where('person_id', '=', id)
          .returningAll()
          .executeTakeFirstOrThrow();
      } else {
        if (await currentOnlineChallenge(db, id))
          throw new ActionNotAllowedError(
            'Finish or decline the current character challenge first'
          );
        if (row[column] < 1) throw new ActionNotAllowedError('No tickets of this type available');
        if (missing.length && draw(100) < offer.successPercent) {
          challengeId = randomUUID();
          await db
            .insertInto('online_character_challenge')
            .values({
              id: challengeId,
              person_id: id,
              character_id: missing[draw(missing.length)].id,
            })
            .execute();
        }
        awardedGems = challengeId ? 0 : missing.length === 0 ? 2 : 1;
        row = await db
          .updateTable('online_rating')
          .set({
            [column]: row[column] - 1,
            gems: row.gems + awardedGems,
          })
          .where('person_id', '=', id)
          .returningAll()
          .executeTakeFirstOrThrow();
      }
      await db
        .insertInto('online_character_action')
        .values({
          person_id: id,
          request_id: payload.requestId,
          operation,
          ticket_type: payload.type,
          acquired_character: acquiredCharacterId ?? null,
          challenge_id: challengeId ?? null,
          awarded_gems: awardedGems,
        })
        .execute();
    }
    const challenge = challengeId
      ? await db
          .selectFrom('online_character_challenge')
          .selectAll()
          .where('id', '=', challengeId)
          .executeTakeFirstOrThrow()
      : undefined;
    return {
      account: onlineAccount(row, Date.now()),
      collection: await collection(db, row),
      acquiredCharacterId,
      awardedGems,
      characterChallenge:
        challenge && !challenge.acknowledged ? challengeView(challenge) : undefined,
    };
  });
}

/** Consumable purchases reuse the account's receipt ledger and wallet row lock. */
export async function buyOnlineMagicTool(
  context: Context,
  payload: BuyOnlineMagicToolPayload
): Promise<OnlineMagicToolResult> {
  const offer = onlineMagicToolOffers.find((item) => item.id === payload.itemId);
  if (!offer || !/^[a-zA-Z0-9_-]{16,80}$/.test(payload.requestId))
    throw new DataMalformedError('Provide a magic tool and a unique request ID');
  if (payload.itemId !== 'crystal')
    return transactOnlineTicket(
      context,
      { type: payload.itemId === 'silverTicket' ? 'SILVER' : 'GOLD', requestId: payload.requestId },
      'buy'
    );
  const id = await ensureOnlineAccount(context);
  return context.db.transaction().execute(async (db) => {
    let row = await db
      .selectFrom('online_rating')
      .selectAll()
      .where('person_id', '=', id)
      .forUpdate()
      .executeTakeFirstOrThrow();
    const previous = await db
      .selectFrom('online_character_action')
      .selectAll()
      .where('person_id', '=', id)
      .where('request_id', '=', payload.requestId)
      .executeTakeFirst();
    if (previous) {
      if (previous.operation !== 'buy' || previous.ticket_type !== 'CRYSTAL')
        throw new DataMalformedError('Request ID already used for another purchase');
    } else {
      if (row.coins < offer.price)
        throw new ActionNotAllowedError('Not enough coins for this crystal');
      row = await db
        .updateTable('online_rating')
        .set({ coins: row.coins - offer.price, gems: row.gems + 1 })
        .where('person_id', '=', id)
        .returningAll()
        .executeTakeFirstOrThrow();
      await db
        .insertInto('online_character_action')
        .values({
          person_id: id,
          request_id: payload.requestId,
          operation: 'buy',
          ticket_type: 'CRYSTAL',
          acquired_character: null,
          challenge_id: null,
          awarded_gems: 1,
        })
        .execute();
    }
    return { account: onlineAccount(row, Date.now()), collection: await collection(db, row) };
  });
}
