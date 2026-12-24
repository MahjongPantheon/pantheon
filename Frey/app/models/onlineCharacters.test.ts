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
import type { Context } from '../context';
import { createDbConstructor } from '../database/db';
import { RedisClientMock } from '../helpers/cache/RedisClient';
import { ActionNotAllowedError, DataMalformedError } from '../helpers/errors';
import { createUser, makeFreyClient, makeUniqueEmail } from '../tests/helpers';
import { getOnlineAccount, refillOnlineCoins } from './onlineCoins';
import {
  getOnlineCharacters,
  getPlayerCharacters,
  selectOnlineCharacter,
  transactOnlineTicket,
  updateOnlineOutfit,
  contributeOnlineOutfit,
} from './onlineCharacters';
import { onlineCharacters } from './onlineCharacterCatalog';
import {
  startOnlineChallenge,
  finishOnlineChallenge,
  acknowledgeOnlineChallenge,
} from './onlineChallenges';

describe('Persistent character tickets and selection', () => {
  const db = createDbConstructor(true)();
  let credentials: { personId: number; authToken: string };
  const context = (): Context => ({
    db,
    redisClient: new RedisClientMock(),
    locale: 'en',
    ...credentials,
    currentEventId: null,
    isInternalQuery: false,
  });
  const request = (type: 'SILVER' | 'GOLD' = 'SILVER') => ({ type, requestId: randomUUID() });
  const setBalance = (coins: number, silver = 0, gold = 0) =>
    db
      .updateTable('online_rating')
      .set({ coins, silver_tickets: silver, gold_tickets: gold })
      .where('person_id', '=', credentials.personId)
      .execute();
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
  });
  afterAll(async () => {
    await db.deleteFrom('person').where('id', '=', credentials.personId).execute();
    await db.destroy();
  });

  it('starts with the first two characters, selects the first and lists all 18 IDs', async () => {
    const initial = await getOnlineCharacters(context());
    expect(initial.ownedCharacterIds).toEqual(['female1', 'female2']);
    expect(initial.characters.slice(0, 2)).toEqual([{ id: 'female1' }, { id: 'female2' }]);
    expect(initial.selectedCharacterId).toBe('female1');
    expect(initial.characters).toHaveLength(18);
    expect(new Set(initial.characters.map((item) => item.id)).size).toBe(18);
    expect(initial.characters.some((item) => item.id === 'charbot')).toBe(false);
    expect(initial.ticketOffers).toEqual([
      { type: 'SILVER', price: 12000, successPercent: 15 },
      { type: 'GOLD', price: 18000, successPercent: 25 },
    ]);
    expect(await getPlayerCharacters(context(), { personIds: [credentials.personId] })).toEqual({
      players: [
        {
          personId: credentials.personId,
          characterId: 'female1',
          bondOutfit: false,
          bondUnlocked: false,
        },
      ],
    });
    expect(initial).toMatchObject({
      gems: 0,
      outfitPrice: 20,
      unlockedBondCharacterIds: [],
      activeBondCharacterIds: [],
    });
  });

  it('charges the exact price, keeps separate counters, and deduplicates concurrent purchase retries', async () => {
    await setBalance(30000);
    const silver = request();
    const result = await Promise.all([
      transactOnlineTicket(context(), silver, 'buy'),
      transactOnlineTicket(context(), silver, 'buy'),
    ]);
    expect(result[0].account).toMatchObject({ coins: 18000, silverTickets: 1, goldTickets: 0 });
    expect(result[1]).toEqual(result[0]);
    const gold = await transactOnlineTicket(context(), request('GOLD'), 'buy');
    expect(gold.account).toMatchObject({ coins: 0, silverTickets: 1, goldTickets: 1 });
    await expect(transactOnlineTicket(context(), request(), 'buy')).rejects.toBeInstanceOf(
      ActionNotAllowedError
    );
    await expect(
      transactOnlineTicket(context(), { ...silver, type: 'GOLD' }, 'buy')
    ).rejects.toBeInstanceOf(DataMalformedError);
    // Replaying an old request returns current balances, without another debit.
    expect((await transactOnlineTicket(context(), silver, 'buy')).account).toEqual(gold.account);
  });

  it('keeps contributions per character, unlocks automatically at 20 and never refunds when changing outfits', async () => {
    await db
      .updateTable('online_rating')
      .set({ gems: 30 })
      .where('person_id', '=', credentials.personId)
      .execute();
    const fund = (characterId: string, amount: number) =>
      contributeOnlineOutfit(context(), { characterId, amount, requestId: randomUUID() });
    const first = await fund('female1', 7);
    expect(first.gems).toBe(23);
    expect(first.outfitProgress.find((item) => item.characterId === 'female1')?.spentGems).toBe(7);
    expect(first.unlockedBondCharacterIds).toEqual([]);
    await fund('female2', 4);
    const unlocked = await fund('female1', 13);
    expect(unlocked.gems).toBe(6);
    expect(unlocked.unlockedBondCharacterIds).toEqual(['female1']);
    expect(unlocked.activeBondCharacterIds).toEqual(['female1']);
    expect(unlocked.outfitProgress.find((item) => item.characterId === 'female2')?.spentGems).toBe(
      4
    );
    const regular = await updateOnlineOutfit(context(), {
      characterId: 'female1',
      bondOutfit: false,
    });
    expect(regular.gems).toBe(6);
    expect(regular.outfitProgress.find((item) => item.characterId === 'female1')?.spentGems).toBe(
      20
    );
  });

  it('deduplicates simultaneous contributions and rejects receipt reuse with different amounts or characters', async () => {
    await db
      .updateTable('online_rating')
      .set({ gems: 20 })
      .where('person_id', '=', credentials.personId)
      .execute();
    const payload = { characterId: 'female1', amount: 8, requestId: randomUUID() };
    await Promise.all([
      contributeOnlineOutfit(context(), payload),
      contributeOnlineOutfit(context(), payload),
    ]);
    expect((await getOnlineCharacters(context())).gems).toBe(12);
    await expect(
      contributeOnlineOutfit(context(), { ...payload, amount: 9 })
    ).rejects.toBeInstanceOf(DataMalformedError);
    await expect(
      contributeOnlineOutfit(context(), { ...payload, characterId: 'female2' })
    ).rejects.toBeInstanceOf(DataMalformedError);
    const complete = { ...payload, amount: 12, requestId: randomUUID() };
    await contributeOnlineOutfit(context(), complete);
    expect((await contributeOnlineOutfit(context(), complete)).gems).toBe(0);
  });

  it('rejects invalid amounts, unowned characters, overspending and contributions beyond the remaining requirement', async () => {
    await db
      .updateTable('online_rating')
      .set({ gems: 10 })
      .where('person_id', '=', credentials.personId)
      .execute();
    const payload = { characterId: 'female1', amount: 1, requestId: randomUUID() };
    for (const amount of [-1, 0, 0.5, 21, NaN])
      await expect(
        contributeOnlineOutfit(context(), { ...payload, amount })
      ).rejects.toBeInstanceOf(DataMalformedError);
    await expect(
      contributeOnlineOutfit(context(), { ...payload, requestId: '' })
    ).rejects.toBeInstanceOf(DataMalformedError);
    for (const characterId of ['female3', 'charbot', 'missing'])
      await expect(
        contributeOnlineOutfit(context(), { ...payload, characterId })
      ).rejects.toBeInstanceOf(ActionNotAllowedError);
    await expect(
      contributeOnlineOutfit(context(), { ...payload, amount: 11 })
    ).rejects.toBeInstanceOf(ActionNotAllowedError);
    await contributeOnlineOutfit(context(), { ...payload, amount: 10 });
    await db
      .updateTable('online_rating')
      .set({ gems: 20 })
      .where('person_id', '=', credentials.personId)
      .execute();
    await expect(
      contributeOnlineOutfit(context(), { ...payload, amount: 11, requestId: randomUUID() })
    ).rejects.toBeInstanceOf(ActionNotAllowedError);
    // Older clients also pay only the remaining requirement.
    expect(
      (await updateOnlineOutfit(context(), { characterId: 'female1', bondOutfit: true }, true)).gems
    ).toBe(10);
    await expect(
      contributeOnlineOutfit(context(), { ...payload, requestId: randomUUID() })
    ).rejects.toBeInstanceOf(ActionNotAllowedError);
  });

  it('serializes purchases against refills without overwriting coins or tickets', async () => {
    await setBalance(12000);
    const result = await Promise.allSettled([
      transactOnlineTicket(context(), request(), 'buy'),
      refillOnlineCoins(context()),
    ]);
    expect(result[0].status).toBe('fulfilled');
    const account = await getOnlineAccount(context());
    expect(account.silverTickets).toBe(1);
    expect([0, 1000]).toContain(account.coins);
    expect(account.goldTickets).toBe(0);
  });

  it.each([
    ['SILVER', 15],
    ['GOLD', 25],
  ] as const)(
    '%s uses the exact success boundary, consumes one ticket on either outcome, and never gives a duplicate',
    async (type, chance) => {
      await setBalance(1234, 2, 2);
      const failed = await transactOnlineTicket(context(), request(type), 'spend', () => chance);
      expect(failed.acquiredCharacterId).toBeUndefined();
      expect(failed.collection.ownedCharacterIds).toEqual(['female1', 'female2']);
      expect(failed.awardedGems).toBe(1);
      expect(failed.collection.gems).toBe(1);
      const win = request(type);
      const random = vi
        .fn()
        .mockReturnValueOnce(chance - 1)
        .mockReturnValueOnce(15);
      const result = await transactOnlineTicket(context(), win, 'spend', random);
      expect(random.mock.calls).toEqual([[100], [16]]);
      expect(result.acquiredCharacterId).toBeUndefined();
      expect(result.characterChallenge).toMatchObject({ characterId: 'male4', status: 'OFFERED' });
      expect(result.awardedGems).toBe(0);
      expect(result.collection.gems).toBe(1);
      expect(result.collection.ownedCharacterIds).toEqual(['female1', 'female2']);
      expect(result.account).toMatchObject({
        coins: 1234,
        silverTickets: type === 'SILVER' ? 0 : 2,
        goldTickets: type === 'GOLD' ? 0 : 2,
      });
      const noRedraw = vi.fn(() => {
        throw new Error('A retry must not draw again');
      });
      expect(await transactOnlineTicket(context(), win, 'spend', noRedraw)).toEqual(result);
      const owner = { ...context(), isInternalQuery: true };
      const match = {
        challengeId: result.characterChallenge!.id,
        personId: credentials.personId,
        matchId: randomUUID(),
      };
      await startOnlineChallenge(owner, match);
      await finishOnlineChallenge(owner, {
        ...match,
        playerScore: 30000,
        targetScore: 25000,
        forfeited: false,
      });
      await acknowledgeOnlineChallenge(context(), { challengeId: match.challengeId });
      await setBalance(1234, 1, 1);
      const fresh = await transactOnlineTicket(context(), request(type), 'spend', () => 0);
      expect(fresh.characterChallenge?.characterId).toBe('female3');
      expect(new Set(fresh.collection.ownedCharacterIds).size).toBe(3);
    }
  );

  it('allows only one concurrent spend of the last ticket', async () => {
    await setBalance(1234, 1);
    const results = await Promise.allSettled([
      transactOnlineTicket(context(), request(), 'spend', () => 99),
      transactOnlineTicket(context(), request(), 'spend', () => 99),
    ]);
    expect(results.filter((item) => item.status === 'fulfilled')).toHaveLength(1);
    expect(results.filter((item) => item.status === 'rejected')).toHaveLength(1);
    expect(await getOnlineAccount(context())).toMatchObject({ coins: 1234, silverTickets: 0 });
    expect((await getOnlineCharacters(context())).gems).toBe(1);
  });

  it('awards a missed draw once across concurrent retries and preserves historical receipts', async () => {
    await setBalance(0, 2);
    const miss = request();
    const random = vi.fn(() => 99);
    const results = await Promise.all([
      transactOnlineTicket(context(), miss, 'spend', random),
      transactOnlineTicket(context(), miss, 'spend', random),
    ]);
    expect(random).toHaveBeenCalledOnce();
    expect(results[0]).toEqual(results[1]);
    expect(results[0].collection.gems).toBe(1);
    expect(results[0].account.silverTickets).toBe(1);
    const historical = request();
    await db
      .insertInto('online_character_action')
      .values({
        person_id: credentials.personId,
        request_id: historical.requestId,
        operation: 'spend',
        ticket_type: 'SILVER',
        acquired_character: null,
      })
      .execute();
    const replay = await transactOnlineTicket(context(), historical, 'spend');
    expect(replay.awardedGems).toBe(0);
    expect(replay.collection.gems).toBe(1);
    expect(replay.account.silverTickets).toBe(1);
  });

  it('unlocks and equips an owned outfit for exactly 20 gems, charging concurrent retries once', async () => {
    await db
      .updateTable('online_rating')
      .set({ gems: 40 })
      .where('person_id', '=', credentials.personId)
      .execute();
    const payload = { characterId: 'female1', bondOutfit: true };
    const results = await Promise.all([
      updateOnlineOutfit(context(), payload, true),
      updateOnlineOutfit(context(), payload, true),
    ]);
    expect(results[0]).toEqual(results[1]);
    expect(results[0]).toMatchObject({
      gems: 20,
      unlockedBondCharacterIds: ['female1'],
      activeBondCharacterIds: ['female1'],
    });
    await updateOnlineOutfit(context(), { characterId: 'female2', bondOutfit: true }, true);
    for (let retry = 0; retry < 2; retry++)
      await updateOnlineOutfit(context(), { ...payload, bondOutfit: false });
    // An old unlock acknowledgement must not re-equip an outfit subsequently changed back.
    await updateOnlineOutfit(context(), payload, true);
    const fresh = createDbConstructor(true)();
    try {
      expect(await getOnlineCharacters({ ...context(), db: fresh })).toMatchObject({
        gems: 0,
        activeBondCharacterIds: ['female2'],
        unlockedBondCharacterIds: ['female1', 'female2'],
      });
      expect(
        (
          await getPlayerCharacters(
            { ...context(), db: fresh },
            { personIds: [credentials.personId] }
          )
        ).players[0]
      ).toMatchObject({ bondOutfit: false, bondUnlocked: true });
      await selectOnlineCharacter(context(), { characterId: 'female2' });
      expect(
        (
          await getPlayerCharacters(
            { ...context(), db: fresh },
            { personIds: [credentials.personId] }
          )
        ).players[0]
      ).toMatchObject({ characterId: 'female2', bondOutfit: true });
    } finally {
      await fresh.destroy();
    }
  });

  it('rejects insufficient gems, locked characters, bots and locked outfit selections', async () => {
    await db
      .updateTable('online_rating')
      .set({ gems: 19 })
      .where('person_id', '=', credentials.personId)
      .execute();
    for (const characterId of ['female1', 'female3', 'charbot', 'female1_bond', 'invalid'])
      await expect(
        updateOnlineOutfit(context(), { characterId, bondOutfit: true }, true)
      ).rejects.toBeInstanceOf(ActionNotAllowedError);
    await expect(
      updateOnlineOutfit(context(), { characterId: 'female1', bondOutfit: true })
    ).rejects.toBeInstanceOf(ActionNotAllowedError);
    expect((await getOnlineCharacters(context())).gems).toBe(19);
  });

  it('serializes competing outfit purchases and ticket rewards without losing gems', async () => {
    await setBalance(0, 1);
    await db
      .updateTable('online_rating')
      .set({ gems: 20 })
      .where('person_id', '=', credentials.personId)
      .execute();
    const results = await Promise.allSettled([
      updateOnlineOutfit(context(), { characterId: 'female1', bondOutfit: true }, true),
      updateOnlineOutfit(context(), { characterId: 'female2', bondOutfit: true }, true),
      transactOnlineTicket(context(), request(), 'spend', () => 99),
    ]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(2);
    expect(await getOnlineCharacters(context())).toMatchObject({ gems: 1 });
    expect((await getOnlineCharacters(context())).unlockedBondCharacterIds).toHaveLength(1);
  });

  it('persists an owned selection across database connections and rejects locked or bot selections', async () => {
    expect(
      (await selectOnlineCharacter(context(), { characterId: 'female2' })).selectedCharacterId
    ).toBe('female2');
    for (const characterId of ['female3', 'charbot', 'invalid'])
      await expect(selectOnlineCharacter(context(), { characterId })).rejects.toBeInstanceOf(
        ActionNotAllowedError
      );
    const fresh = createDbConstructor(true)();
    try {
      expect((await getOnlineCharacters({ ...context(), db: fresh })).selectedCharacterId).toBe(
        'female2'
      );
    } finally {
      await fresh.destroy();
    }
  });

  it('converts each silver or gold ticket into two gems exactly once with a full team', async () => {
    await setBalance(20000, 1, 1);
    await db
      .updateTable('online_rating')
      .set({ owned_characters: onlineCharacters.map((item) => item.id) })
      .where('person_id', '=', credentials.personId)
      .execute();
    await transactOnlineTicket(context(), request(), 'buy');
    const random = vi.fn(() => {
      throw new Error('No missing characters to roll');
    });
    const silver = request();
    const result = await transactOnlineTicket(context(), silver, 'spend', random);
    expect(result.awardedGems).toBe(2);
    expect(result.collection.gems).toBe(2);
    expect(result.characterChallenge).toBeUndefined();
    const gold = await transactOnlineTicket(context(), request('GOLD'), 'spend', random);
    expect(gold.awardedGems).toBe(2);
    expect(gold.collection.gems).toBe(4);
    const retry = await transactOnlineTicket(context(), silver, 'spend', random);
    expect(retry.awardedGems).toBe(2);
    expect(retry.collection.gems).toBe(4);
    expect(random).not.toHaveBeenCalled();
    expect(await getOnlineAccount(context())).toMatchObject({
      coins: 8000,
      silverTickets: 1,
      goldTickets: 0,
    });
  });

  it('requires the owner credentials and validates malformed and conflicting requests', async () => {
    const headers = {
      'x-current-person-id': String(credentials.personId),
      'x-auth-token': credentials.authToken,
    };
    const client = makeFreyClient();
    expect((await client.GetOnlineCharacters({}, { headers })).selectedCharacterId).toBe('female1');
    expect(
      (await client.SelectOnlineCharacter({ characterId: 'female2' }, { headers }))
        .selectedCharacterId
    ).toBe('female2');
    await expect(client.GetOnlineCharacters({})).rejects.toMatchObject({
      code: 'permission_denied',
    });
    await expect(client.UnlockOnlineOutfit({ characterId: 'female1' })).rejects.toMatchObject({
      code: 'permission_denied',
    });
    await expect(
      client.ContributeOnlineOutfit({ characterId: 'female1', amount: 1, requestId: randomUUID() })
    ).rejects.toMatchObject({ code: 'permission_denied' });
    await expect(
      client.SelectOnlineOutfit({ characterId: 'female1', bondOutfit: false })
    ).rejects.toMatchObject({ code: 'permission_denied' });
    await db
      .updateTable('online_rating')
      .set({ gems: 20 })
      .where('person_id', '=', credentials.personId)
      .execute();
    expect(
      await client.ContributeOnlineOutfit(
        { characterId: 'female1', amount: 20, requestId: randomUUID() },
        { headers }
      )
    ).toMatchObject({
      gems: 0,
      activeBondCharacterIds: ['female1'],
    });
    expect(
      (await client.SelectOnlineOutfit({ characterId: 'female1', bondOutfit: false }, { headers }))
        .activeBondCharacterIds
    ).toEqual([]);
    for (const operation of [client.BuyOnlineTicket, client.SpendOnlineTicket])
      await expect(operation(request())).rejects.toMatchObject({ code: 'permission_denied' });
    await expect(
      transactOnlineTicket(context(), { type: 'SILVER', requestId: 'short' }, 'buy')
    ).rejects.toBeInstanceOf(DataMalformedError);
    await expect(getPlayerCharacters(context(), { personIds: [-1] })).rejects.toBeInstanceOf(
      DataMalformedError
    );
    await expect(
      getPlayerCharacters(context(), { personIds: Array.from({ length: 251 }, (_, i) => i + 1) })
    ).rejects.toBeInstanceOf(DataMalformedError);
    expect(await getPlayerCharacters(context(), { personIds: [] })).toEqual({ players: [] });
    await setBalance(12000);
    const buy = request();
    expect((await client.BuyOnlineTicket(buy, { headers })).account.coins).toBe(0);
    await expect(client.SpendOnlineTicket(buy, { headers })).rejects.toMatchObject({
      code: 'malformed',
    });
  });
});
