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
  BuyOnlineShopItemPayload,
  OnlineShopCollection,
  SelectOnlineShopItemsPayload,
} from 'tsclients/proto/frey.pb';
import {
  backgroundCharacters,
  defaultShopItems,
  initialBackgroundIds,
  shopItems,
  shopKinds,
  type BackgroundId,
  type ShopKind,
} from '../../../Common/shop';
import type { Context } from '../context';
import type { Database } from '../database/db';
import type { Database as Schema } from '../database/schema';
import { ActionNotAllowedError, DataMalformedError } from '../helpers/errors';
import { ensureOnlineAccount } from './onlineCoins';
import { onlineMagicToolOffers } from './onlineCharacterCatalog';

type Account = Selectable<Schema['online_rating']>;

async function availableShopItems(db: Database, row: Account) {
  const wins = await db
    .selectFrom('online_character_challenge')
    .select('character_id')
    .distinct()
    .where('person_id', '=', row.person_id)
    .where('status', '=', 'WON')
    .execute();
  const achievedCharacters = new Set(wins.map((win) => win.character_id));
  return shopItems.filter((item) => {
    if (item.kind !== 'background' || row.owned_shop_items.includes(item.id)) return true;
    const id = item.id.slice('background:'.length) as BackgroundId;
    return (
      initialBackgroundIds.includes(id) ||
      backgroundCharacters[id].some((character) => achievedCharacters.has(character))
    );
  });
}

function collection(row: Account, items: typeof shopItems): OnlineShopCollection {
  return {
    items,
    ownedItemIds: [...defaultShopItems, ...row.owned_shop_items],
    // Older accounts predate the tile-back category and use its free default.
    selectedItemIds: row.selected_shop_items.some((id) => id.startsWith('back:'))
      ? row.selected_shop_items
      : [...row.selected_shop_items, 'back:cedar'],
    gems: row.gems,
    magicToolOffers: onlineMagicToolOffers,
  };
}

export async function getOnlineShop(context: Context): Promise<OnlineShopCollection> {
  const personId = await ensureOnlineAccount(context);
  const row = await context.db
    .selectFrom('online_rating')
    .selectAll()
    .where('person_id', '=', personId)
    .executeTakeFirstOrThrow();
  return collection(row, await availableShopItems(context.db, row));
}

/** The wallet row lock also serializes purchases with outfit funding and rewards. */
export async function buyOnlineShopItem(
  context: Context,
  payload: BuyOnlineShopItemPayload
): Promise<OnlineShopCollection> {
  const item = shopItems.find((candidate) => candidate.id === payload.itemId);
  if (!item) throw new DataMalformedError('Unknown shop item');
  const personId = await ensureOnlineAccount(context);
  return context.db.transaction().execute(async (db) => {
    const row = await db
      .selectFrom('online_rating')
      .selectAll()
      .where('person_id', '=', personId)
      .forUpdate()
      .executeTakeFirstOrThrow();
    const items = await availableShopItems(db, row);
    if (defaultShopItems.includes(item.id) || row.owned_shop_items.includes(item.id))
      return collection(row, items);
    if (!items.some((available) => available.id === item.id))
      throw new ActionNotAllowedError(
        'Win a challenge with a character from this background first'
      );
    if (row.gems < item.price) throw new ActionNotAllowedError('Not enough gems for this item');
    return collection(
      await db
        .updateTable('online_rating')
        .set({
          gems: row.gems - item.price,
          owned_shop_items: [...row.owned_shop_items, item.id],
        })
        .where('person_id', '=', personId)
        .returningAll()
        .executeTakeFirstOrThrow(),
      items
    );
  });
}

export async function selectOnlineShopItems(
  context: Context,
  payload: SelectOnlineShopItemsPayload
): Promise<OnlineShopCollection> {
  const ids = [...new Set(payload.itemIds)];
  if (
    !shopKinds.includes(payload.kind as ShopKind) ||
    (payload.kind !== 'background' && ids.length !== 1) ||
    ids.length > shopItems.length ||
    ids.some((id) => !shopItems.some((item) => item.id === id && item.kind === payload.kind))
  )
    throw new DataMalformedError('Choose valid items from one shop category');
  const personId = await ensureOnlineAccount(context);
  return context.db.transaction().execute(async (db) => {
    const row = await db
      .selectFrom('online_rating')
      .selectAll()
      .where('person_id', '=', personId)
      .forUpdate()
      .executeTakeFirstOrThrow();
    if (ids.some((id) => !defaultShopItems.includes(id) && !row.owned_shop_items.includes(id)))
      throw new ActionNotAllowedError('Choose items you own');
    const retained = row.selected_shop_items.filter((id) =>
      shopItems.some((item) => item.id === id && item.kind !== payload.kind)
    );
    return collection(
      await db
        .updateTable('online_rating')
        .set({
          selected_shop_items: [...retained, ...ids],
        })
        .where('person_id', '=', personId)
        .returningAll()
        .executeTakeFirstOrThrow(),
      await availableShopItems(db, row)
    );
  });
}
