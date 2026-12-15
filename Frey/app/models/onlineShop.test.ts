import { defaultShopItems } from '../../../Common/shop';
import type { Context } from '../context';
import { createDbConstructor } from '../database/db';
import { RedisClientMock } from '../helpers/cache/RedisClient';
import { ActionNotAllowedError, DataMalformedError } from '../helpers/errors';
import { createUser, makeFreyClient, makeUniqueEmail } from '../tests/helpers';
import { getOnlineAccount } from './onlineCoins';
import {
  getOnlineCharacters,
  updateOnlineOutfit,
  buyOnlineMagicTool,
  transactOnlineTicket,
} from './onlineCharacters';
import { buyOnlineShopItem, getOnlineShop, selectOnlineShopItems } from './onlineShop';

describe('Persistent gem shop', () => {
  const db = createDbConstructor(true)();
  let credentials: { personId: number; authToken: string };
  const context = (): Context => ({
    db,
    ...credentials,
    redisClient: new RedisClientMock(),
    locale: 'en',
    currentEventId: null,
    isInternalQuery: false,
  });
  const balance = (gems: number) =>
    db
      .updateTable('online_rating')
      .set({ gems })
      .where('person_id', '=', credentials.personId)
      .execute();
  beforeAll(async () => {
    credentials = await createUser(makeFreyClient(), makeUniqueEmail());
  });
  beforeEach(async () => {
    await db.deleteFrom('online_rating').where('person_id', '=', credentials.personId).execute();
    await getOnlineAccount(context());
  });
  afterAll(async () => {
    await db.deleteFrom('person').where('id', '=', credentials.personId).execute();
    await db.destroy();
  });

  it('offers every custom item for five gems and grants the three free defaults', async () => {
    const shop = await getOnlineShop(context());
    expect(shop.ownedItemIds).toEqual(defaultShopItems);
    expect(shop.selectedItemIds).toEqual(shop.ownedItemIds);
    expect(shop.items.filter((item) => item.price === 5)).toHaveLength(73);
    expect(
      shop.items
        .filter((item) => item.price === 0)
        .map((item) => item.id)
        .sort()
    ).toEqual([...shop.ownedItemIds].sort());
    expect(shop.gems).toBe(0);
    expect(shop.magicToolOffers).toEqual([
      { id: 'silverTicket', price: 5000 },
      { id: 'goldTicket', price: 7500 },
      { id: 'crystal', price: 3000 },
    ]);
  });

  it('uses cedar for legacy accounts, requires ownership and charges a tile back only once', async () => {
    expect((await getOnlineShop(context())).selectedItemIds).toContain('back:cedar');
    await expect(
      selectOnlineShopItems(context(), { kind: 'tileBack', itemIds: ['back:obsidian'] })
    ).rejects.toBeInstanceOf(ActionNotAllowedError);
    await balance(4);
    await expect(buyOnlineShopItem(context(), { itemId: 'back:obsidian' })).rejects.toBeInstanceOf(
      ActionNotAllowedError
    );
    await balance(5);
    await buyOnlineShopItem(context(), { itemId: 'back:obsidian' });
    const repeated = await buyOnlineShopItem(context(), { itemId: 'back:obsidian' });
    expect(repeated.gems).toBe(0);
    expect(repeated.ownedItemIds).toContain('back:obsidian');
    expect(repeated.selectedItemIds).toContain('back:cedar');
    await selectOnlineShopItems(context(), { kind: 'tileBack', itemIds: ['back:obsidian'] });
    expect((await getOnlineShop(context())).selectedItemIds).toEqual([
      'stick:classic',
      'surface:1',
      'back:obsidian',
    ]);
    await expect(
      selectOnlineShopItems(context(), {
        kind: 'tileBack',
        itemIds: ['back:cedar', 'back:obsidian'],
      })
    ).rejects.toBeInstanceOf(DataMalformedError);
  });

  it('buys both ticket types and a crystal with coins, without spending existing gems', async () => {
    await db
      .updateTable('online_rating')
      .set({ coins: 15500, gems: 7 })
      .where('person_id', '=', credentials.personId)
      .execute();
    const silver = await buyOnlineMagicTool(context(), {
      itemId: 'silverTicket',
      requestId: 'magic-silver-purchase',
    });
    expect(silver.account).toMatchObject({ coins: 10500, silverTickets: 1, goldTickets: 0 });
    const gold = await buyOnlineMagicTool(context(), {
      itemId: 'goldTicket',
      requestId: 'magic-gold-purchase',
    });
    expect(gold.account).toMatchObject({ coins: 3000, silverTickets: 1, goldTickets: 1 });
    const crystal = await buyOnlineMagicTool(context(), {
      itemId: 'crystal',
      requestId: 'magic-crystal-purchase',
    });
    expect(crystal.account).toMatchObject({ coins: 0, silverTickets: 1, goldTickets: 1 });
    expect(crystal.collection.gems).toBe(8);
    expect((await getOnlineShop(context())).gems).toBe(8);
  });

  it('charges a crystal only once across concurrent requests and retries at zero coins', async () => {
    const payload = { itemId: 'crystal', requestId: 'same-crystal-purchase' };
    const results = await Promise.all([
      buyOnlineMagicTool(context(), payload),
      buyOnlineMagicTool(context(), payload),
    ]);
    expect(results.map((result) => result.collection.gems)).toEqual([1, 1]);
    const repeated = await buyOnlineMagicTool(context(), payload);
    expect(repeated.account.coins).toBe(0);
    expect(repeated.collection.gems).toBe(1);
    await expect(
      buyOnlineMagicTool(context(), { ...payload, requestId: 'another-crystal-purchase' })
    ).rejects.toBeInstanceOf(ActionNotAllowedError);
  });

  it('serializes competing coin purchases and rejects reuse of a receipt for a different product', async () => {
    await db
      .updateTable('online_rating')
      .set({ coins: 5000 })
      .where('person_id', '=', credentials.personId)
      .execute();
    const results = await Promise.allSettled([
      buyOnlineMagicTool(context(), {
        itemId: 'silverTicket',
        requestId: 'competing-silver-purchase',
      }),
      buyOnlineMagicTool(context(), { itemId: 'crystal', requestId: 'competing-crystal-purchase' }),
    ]);
    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    const account = await getOnlineAccount(context());
    const characters = await getOnlineCharacters(context());
    expect(account.coins + account.silverTickets * 5000 + characters.gems * 3000).toBe(5000);
    const winner = account.silverTickets
      ? 'competing-silver-purchase'
      : 'competing-crystal-purchase';
    await expect(
      buyOnlineMagicTool(context(), {
        itemId: account.silverTickets ? 'crystal' : 'silverTicket',
        requestId: winner,
      })
    ).rejects.toBeInstanceOf(DataMalformedError);
    await expect(
      transactOnlineTicket(context(), { type: 'GOLD', requestId: winner }, 'buy')
    ).rejects.toBeInstanceOf(DataMalformedError);
  });

  it('validates magic-tool requests and never charges an unaffordable purchase', async () => {
    await db
      .updateTable('online_rating')
      .set({ coins: 2999 })
      .where('person_id', '=', credentials.personId)
      .execute();
    await expect(
      buyOnlineMagicTool(context(), { itemId: 'crystal', requestId: 'unaffordable-crystal' })
    ).rejects.toBeInstanceOf(ActionNotAllowedError);
    for (const payload of [
      { itemId: 'unknown', requestId: 'unknown-magic-purchase' },
      { itemId: 'crystal', requestId: '' },
      { itemId: 'crystal', requestId: 'invalid request id' },
    ])
      await expect(buyOnlineMagicTool(context(), payload)).rejects.toBeInstanceOf(
        DataMalformedError
      );
    expect((await getOnlineAccount(context())).coins).toBe(2999);
    expect((await getOnlineCharacters(context())).gems).toBe(0);
  });

  it('charges once across concurrent requests and lost-response retries, including at zero balance', async () => {
    await balance(5);
    const payload = { itemId: 'stick:fish' };
    await Promise.all([
      buyOnlineShopItem(context(), payload),
      buyOnlineShopItem(context(), payload),
    ]);
    expect(await buyOnlineShopItem(context(), payload)).toMatchObject({
      gems: 0,
      ownedItemIds: [...defaultShopItems, 'stick:fish'],
    });
    expect((await getOnlineCharacters(context())).gems).toBe(0);
    expect((await getOnlineShop(context())).selectedItemIds).not.toContain('stick:fish');
  });

  it('cannot overspend across different purchases or the shared outfit wallet', async () => {
    await balance(20);
    const results = await Promise.allSettled([
      updateOnlineOutfit(context(), { characterId: 'female1', bondOutfit: true }, true),
      buyOnlineShopItem(context(), { itemId: 'surface:2' }),
      buyOnlineShopItem(context(), { itemId: 'stick:fish' }),
    ]);
    const shop = await getOnlineShop(context());
    const characters = await getOnlineCharacters(context());
    const spent =
      (shop.ownedItemIds.length - defaultShopItems.length) * 5 +
      characters.unlockedBondCharacterIds.length * 20;
    expect(shop.gems + spent).toBe(20);
    expect(shop.gems).toBeGreaterThanOrEqual(0);
    expect(results.some((result) => result.status === 'rejected')).toBe(true);
  });

  it('rejects unknown and unowned choices, insufficient funds, and invalid category selections', async () => {
    await expect(buyOnlineShopItem(context(), { itemId: 'surface:2' })).rejects.toBeInstanceOf(
      ActionNotAllowedError
    );
    await expect(buyOnlineShopItem(context(), { itemId: 'invalid' })).rejects.toBeInstanceOf(
      DataMalformedError
    );
    await expect(
      selectOnlineShopItems(context(), { kind: 'riichiStick', itemIds: ['stick:fish'] })
    ).rejects.toBeInstanceOf(ActionNotAllowedError);
    for (const payload of [
      { kind: 'unknown', itemIds: [] },
      { kind: 'riichiStick', itemIds: [] },
      { kind: 'riichiStick', itemIds: ['stick:classic', 'stick:fish'] },
      { kind: 'background', itemIds: ['surface:1'] },
      { kind: 'background', itemIds: ['background:unknown'] },
    ])
      await expect(selectOnlineShopItems(context(), payload)).rejects.toBeInstanceOf(
        DataMalformedError
      );
    expect((await getOnlineShop(context())).gems).toBe(0);
  });

  it('persists single stick/surface/back choices and multiple background choices independently', async () => {
    await balance(25);
    const ids = [
      'stick:fish',
      'surface:2',
      'back:obsidian',
      'background:above-the-cloudline',
      'background:before-the-break',
    ];
    for (const itemId of ids) await buyOnlineShopItem(context(), { itemId });
    await Promise.all([
      selectOnlineShopItems(context(), { kind: 'riichiStick', itemIds: [ids[0]] }),
      selectOnlineShopItems(context(), { kind: 'tableSurface', itemIds: [ids[1]] }),
      selectOnlineShopItems(context(), { kind: 'tileBack', itemIds: [ids[2]] }),
      selectOnlineShopItems(context(), { kind: 'background', itemIds: [ids[3], ids[4], ids[3]] }),
    ]);
    const fresh = createDbConstructor(true)();
    try {
      expect(new Set((await getOnlineShop({ ...context(), db: fresh })).selectedItemIds)).toEqual(
        new Set(ids)
      );
    } finally {
      await fresh.destroy();
    }
    const cleared = await selectOnlineShopItems(context(), { kind: 'background', itemIds: [] });
    expect(cleared.selectedItemIds.sort()).toEqual(ids.slice(0, 3).sort());
  });

  it('exposes authenticated Twirp purchase and selection endpoints', async () => {
    await balance(5);
    const client = makeFreyClient();
    const options = {
      headers: {
        'X-Current-Person-Id': String(credentials.personId),
        'X-Auth-Token': credentials.authToken,
      },
    };
    await expect(client.GetOnlineShop({})).rejects.toMatchObject({ code: 'permission_denied' });
    const crystal = { itemId: 'crystal', requestId: 'authenticated-crystal' };
    await expect(client.BuyOnlineMagicTool(crystal)).rejects.toMatchObject({
      code: 'permission_denied',
    });
    expect((await client.BuyOnlineMagicTool(crystal, options)).account.coins).toBe(0);
    expect((await client.BuyOnlineMagicTool(crystal, options)).collection.gems).toBe(6);
    expect((await client.BuyOnlineShopItem({ itemId: 'stick:fish' }, options)).gems).toBe(1);
    expect(
      (
        await client.SelectOnlineShopItems(
          { kind: 'riichiStick', itemIds: ['stick:fish'] },
          options
        )
      ).selectedItemIds
    ).toContain('stick:fish');
    expect((await client.GetOnlineShop({}, options)).ownedItemIds).toContain('stick:fish');
  });
});
