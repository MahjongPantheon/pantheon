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

import { randomUUID } from 'node:crypto';
import { backgroundCharacters, backgroundIds, defaultShopItems } from '../../../Common/shop';
import type { Context } from '../context';
import { createDbConstructor } from '../database/db';
import { RedisClientMock } from '../helpers/cache/RedisClient';
import { ActionNotAllowedError, DataMalformedError } from '../helpers/errors';
import { createUser, makeFreyClient, makeUniqueEmail } from '../tests/helpers';
import { getOnlineAccount } from './onlineCoins';
import {
  acknowledgeOnlineChallenge,
  declineOnlineChallenge,
  finishOnlineChallenge,
  startOnlineChallenge,
} from './onlineChallenges';
import { onlineCharacters } from './onlineCharacterCatalog';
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
  const backgrounds = async () =>
    (await getOnlineShop(context())).items
      .filter((item) => item.kind === 'background')
      .map((item) => item.id);
  async function offerChallenge(characterId: string) {
    const claim = {
      challengeId: randomUUID(),
      personId: credentials.personId,
      matchId: randomUUID(),
    };
    await db
      .insertInto('online_character_challenge')
      .values({
        id: claim.challengeId,
        person_id: credentials.personId,
        character_id: characterId,
      })
      .execute();
    return claim;
  }
  async function winChallenge(characterId: string) {
    const claim = await offerChallenge(characterId);
    await startOnlineChallenge({ ...context(), isInternalQuery: true }, claim);
    await finishOnlineChallenge(
      { ...context(), isInternalQuery: true },
      { ...claim, playerScore: 30000, targetScore: 25000, forfeited: false }
    );
    await acknowledgeOnlineChallenge(context(), claim);
  }
  beforeAll(async () => {
    credentials = await createUser(makeFreyClient(), makeUniqueEmail());
  });
  beforeEach(async () => {
    await db.deleteFrom('online_rating').where('person_id', '=', credentials.personId).execute();
    await db
      .deleteFrom('online_character_challenge')
      .where('person_id', '=', credentials.personId)
      .execute();
    await getOnlineAccount(context());
    await db
      .updateTable('online_rating')
      .set({ coins: 3000, welcome_completed: true })
      .where('person_id', '=', credentials.personId)
      .execute();
  });
  afterAll(async () => {
    await db.deleteFrom('person').where('id', '=', credentials.personId).execute();
    await db.destroy();
  });

  it('offers the eight initial backgrounds for five gems and grants the three free defaults', async () => {
    const shop = await getOnlineShop(context());
    expect(shop.ownedItemIds).toEqual(defaultShopItems);
    expect(shop.selectedItemIds).toEqual(shop.ownedItemIds);
    expect(await backgrounds()).toEqual([
      'background:breakfast-at-the-glaziers',
      'background:knees-above-the-sill',
      'background:no-seat-like-the-front',
      'background:rain-after-the-last-curtain',
      'background:sunday-by-the-inland-sea',
      'background:the-last-pear',
      'background:the-moon-delivery',
      'background:the-steps-before-breakfast',
    ]);
    expect(shop.items.filter((item) => item.price === 5)).toHaveLength(21);
    expect(
      shop.items
        .filter((item) => item.price === 0)
        .map((item) => item.id)
        .sort()
    ).toEqual([...shop.ownedItemIds].sort());
    expect(shop.gems).toBe(0);
    expect(shop.magicToolOffers).toEqual([
      { id: 'silverTicket', price: 12000 },
      { id: 'goldTicket', price: 18000 },
      { id: 'crystal', price: 3000 },
    ]);
  });

  it('assigns every background a nonempty cast of collectible characters', () => {
    expect(Object.keys(backgroundCharacters)).toEqual([...backgroundIds]);
    const characters = new Set(onlineCharacters.map((character) => character.id));
    for (const cast of Object.values(backgroundCharacters)) {
      expect(cast.length).toBeGreaterThan(0);
      expect(new Set(cast).size).toBe(cast.length);
      expect(cast.every((id) => characters.has(id))).toBe(true);
    }
  });

  it.each(['female4', 'female6'])(
    'reveals a shared background after winning against %s, including after acknowledgement and reload',
    async (characterId) => {
      const id = 'background:above-the-cloudline';
      const claim = await offerChallenge(characterId);
      expect(await backgrounds()).not.toContain(id);
      await startOnlineChallenge({ ...context(), isInternalQuery: true }, claim);
      expect(await backgrounds()).not.toContain(id);
      await finishOnlineChallenge(
        { ...context(), isInternalQuery: true },
        { ...claim, playerScore: 30000, targetScore: 25000, forfeited: false }
      );
      expect(await backgrounds()).toContain(id);
      expect(await backgrounds()).not.toContain('background:moths-at-the-window');
      await acknowledgeOnlineChallenge(context(), claim);
      const fresh = createDbConstructor(true)();
      try {
        const shop = await getOnlineShop({ ...context(), db: fresh });
        expect(shop.items).toContainEqual({ id, kind: 'background', price: 5 });
        expect(shop.ownedItemIds).not.toContain(id);
      } finally {
        await fresh.destroy();
      }
      await balance(5);
      expect((await buyOnlineShopItem(context(), { itemId: id })).gems).toBe(0);
      expect(
        (await selectOnlineShopItems(context(), { kind: 'background', itemIds: [id] }))
          .selectedItemIds
      ).toContain(id);
    }
  );

  it.each([
    ['decline', 0, 0, false],
    ['loss', 20000, 25000, false],
    ['tie', 25000, 25000, false],
    ['forfeit', 30000, 25000, true],
  ] as const)(
    'keeps backgrounds hidden after a challenge %s',
    async (outcome, playerScore, targetScore, forfeited) => {
      const claim = await offerChallenge('female4');
      if (outcome === 'decline') await declineOnlineChallenge(context(), claim);
      else {
        await startOnlineChallenge({ ...context(), isInternalQuery: true }, claim);
        await finishOnlineChallenge(
          { ...context(), isInternalQuery: true },
          { ...claim, playerScore, targetScore, forfeited }
        );
      }
      await acknowledgeOnlineChallenge(context(), claim);
      expect(await backgrounds()).not.toContain('background:above-the-cloudline');
    }
  );

  it('does not mistake existing character ownership for a challenge win', async () => {
    await db
      .updateTable('online_rating')
      .set({ owned_characters: onlineCharacters.map((character) => character.id) })
      .where('person_id', '=', credentials.personId)
      .execute();
    expect(await backgrounds()).toHaveLength(8);
  });

  it('rejects direct purchases of hidden backgrounds without spending gems', async () => {
    await balance(10);
    await expect(
      buyOnlineShopItem(context(), { itemId: 'background:above-the-cloudline' })
    ).rejects.toBeInstanceOf(ActionNotAllowedError);
    const shop = await getOnlineShop(context());
    expect(shop.gems).toBe(10);
    expect(shop.ownedItemIds).toEqual(defaultShopItems);
    const bought = await buyOnlineShopItem(context(), {
      itemId: 'background:breakfast-at-the-glaziers',
    });
    expect(bought.gems).toBe(5);
    expect(bought.items.some((item) => item.id === 'background:above-the-cloudline')).toBe(false);
  });

  it('keeps previously purchased backgrounds visible, selectable and safe to buy again', async () => {
    const id = 'background:above-the-cloudline';
    await db
      .updateTable('online_rating')
      .set({ owned_shop_items: [id], selected_shop_items: [...defaultShopItems, id] })
      .where('person_id', '=', credentials.personId)
      .execute();
    expect(await backgrounds()).toContain(id);
    expect((await buyOnlineShopItem(context(), { itemId: id })).gems).toBe(0);
    await selectOnlineShopItems(context(), { kind: 'background', itemIds: [] });
    expect(
      (await selectOnlineShopItems(context(), { kind: 'background', itemIds: [id] }))
        .selectedItemIds
    ).toContain(id);
  });

  it('scopes challenge unlocks to their owner', async () => {
    const other = await createUser(makeFreyClient(), makeUniqueEmail());
    try {
      await db
        .insertInto('online_character_challenge')
        .values({
          id: randomUUID(),
          person_id: other.personId,
          character_id: 'female4',
          status: 'WON',
          acknowledged: true,
        })
        .execute();
      expect(await backgrounds()).not.toContain('background:above-the-cloudline');
    } finally {
      await db.deleteFrom('person').where('id', '=', other.personId).execute();
    }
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
      .set({ coins: 33000, gems: 7 })
      .where('person_id', '=', credentials.personId)
      .execute();
    const silver = await buyOnlineMagicTool(context(), {
      itemId: 'silverTicket',
      requestId: 'magic-silver-purchase',
    });
    expect(silver.account).toMatchObject({ coins: 21000, silverTickets: 1, goldTickets: 0 });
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
      .set({ coins: 12000 })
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
    expect(account.coins + account.silverTickets * 12000 + characters.gems * 3000).toBe(12000);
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
    await winChallenge('female4');
    await winChallenge('female9');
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
