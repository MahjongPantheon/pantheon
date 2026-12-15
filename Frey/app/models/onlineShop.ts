import type { Selectable } from 'kysely';
import type {
  BuyOnlineShopItemPayload,
  OnlineShopCollection,
  SelectOnlineShopItemsPayload,
} from 'tsclients/proto/frey.pb';
import { defaultShopItems, shopItems, shopKinds, type ShopKind } from '../../../Common/shop';
import type { Context } from '../context';
import type { Database } from '../database/schema';
import { ActionNotAllowedError, DataMalformedError } from '../helpers/errors';
import { ensureOnlineAccount } from './onlineCoins';
import { onlineMagicToolOffers } from './onlineCharacterCatalog';

function collection(row: Selectable<Database['online_rating']>): OnlineShopCollection {
  return {
    items: shopItems,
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
  return collection(
    await context.db
      .selectFrom('online_rating')
      .selectAll()
      .where('person_id', '=', personId)
      .executeTakeFirstOrThrow()
  );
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
    if (defaultShopItems.includes(item.id) || row.owned_shop_items.includes(item.id))
      return collection(row);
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
        .executeTakeFirstOrThrow()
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
        .executeTakeFirstOrThrow()
    );
  });
}
