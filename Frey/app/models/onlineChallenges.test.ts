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
import { createUser, makeFreyClient, makeUniqueEmail } from '../tests/helpers';
import {
  getOnlineCharacters,
  selectOnlineCharacter,
  transactOnlineTicket,
} from './onlineCharacters';
import { getOnlineAccount } from './onlineCoins';
import {
  declineOnlineChallenge,
  acknowledgeOnlineChallenge,
  startOnlineChallenge,
  finishOnlineChallenge,
} from './onlineChallenges';

const db = createDbConstructor(true)();
let credentials: { personId: number; authToken: string };
const context = (internal = false): Context => ({
  db,
  redisClient: new RedisClientMock(),
  locale: 'en',
  ...credentials,
  currentEventId: null,
  isInternalQuery: internal,
});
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
    .set({ coins: 1234, silver_tickets: 2 })
    .where('person_id', '=', credentials.personId)
    .execute();
});
afterAll(async () => {
  await db.deleteFrom('person').where('id', '=', credentials.personId).execute();
  await db.destroy();
});
async function offer() {
  const request = { type: 'SILVER' as const, requestId: randomUUID() };
  const rolled = await transactOnlineTicket(context(), request, 'spend', () => 0);
  return {
    request,
    rolled,
    challenge: rolled.characterChallenge!,
    claim: {
      challengeId: rolled.characterChallenge!.id,
      personId: credentials.personId,
      matchId: randomUUID(),
    },
  };
}

it('persists a challenge without ownership and deduplicates rolls before allowing selection', async () => {
  const { request, rolled, challenge } = await offer();
  expect(challenge).toMatchObject({ characterId: 'female3', status: 'OFFERED', awardedGems: 0 });
  expect(challenge).not.toHaveProperty('characterName');
  expect((await getOnlineCharacters(context())).characterChallenge).toEqual(challenge);
  expect(rolled.collection.ownedCharacterIds).toEqual(['female1', 'female2']);
  await expect(
    selectOnlineCharacter(context(), { characterId: challenge.characterId })
  ).rejects.toMatchObject({ code: 'permission_denied' });
  expect(
    await transactOnlineTicket(context(), request, 'spend', () => {
      throw new Error('redraw');
    })
  ).toEqual(rolled);
  await expect(
    transactOnlineTicket(context(), { ...request, requestId: randomUUID() }, 'spend')
  ).rejects.toMatchObject({ code: 'permission_denied' });
  expect((await getOnlineAccount(context())).silverTickets).toBe(1);
});

it('declines once for two gems and acknowledges the result without further rewards', async () => {
  const { challenge } = await offer();
  const payload = { challengeId: challenge.id };
  const results = await Promise.all([
    declineOnlineChallenge(context(), payload),
    declineOnlineChallenge(context(), payload),
  ]);
  expect(results[0]).toEqual(results[1]);
  expect(results[0]).toMatchObject({ status: 'DECLINED', awardedGems: 2 });
  expect((await getOnlineCharacters(context())).gems).toBe(2);
  await acknowledgeOnlineChallenge(context(), payload);
  await acknowledgeOnlineChallenge(context(), payload);
  expect((await getOnlineCharacters(context())).characterChallenge).toBeUndefined();
  expect((await getOnlineCharacters(context())).ownedCharacterIds).not.toContain('female3');
});

it.each([
  [30000, 25000, false, 'WON', 0],
  [25000, 25000, false, 'LOST', 5],
  [20000, 25000, false, 'LOST', 5],
  [50000, 10000, true, 'LOST', 5],
] as const)(
  'settles scores %i/%i, forfeit %s as %s exactly once',
  async (playerScore, targetScore, forfeited, status, gems) => {
    const { claim } = await offer();
    expect(await startOnlineChallenge(context(true), claim)).toMatchObject({
      status: 'PLAYING',
      matchId: claim.matchId,
    });
    await startOnlineChallenge(context(true), claim);
    await expect(declineOnlineChallenge(context(), claim)).rejects.toMatchObject({
      code: 'permission_denied',
    });
    const payload = { ...claim, playerScore, targetScore, forfeited };
    const results = await Promise.all([
      finishOnlineChallenge(context(true), payload),
      finishOnlineChallenge(context(true), payload),
    ]);
    expect(results[0]).toEqual(results[1]);
    expect(results[0]).toMatchObject({ status, awardedGems: gems });
    const collection = await getOnlineCharacters(context());
    expect(collection.gems).toBe(gems);
    expect(collection.ownedCharacterIds.includes('female3')).toBe(status === 'WON');
    expect(collection.selectedCharacterId).toBe('female1');
    expect(await getOnlineAccount(context())).toMatchObject({
      coins: 1234,
      silverTickets: 1,
      rating: { rating: 0 },
    });
    await expect(
      finishOnlineChallenge(context(true), { ...payload, playerScore: 50001 })
    ).rejects.toMatchObject({ code: 'malformed' });
  }
);

it('requires the owner for public actions and the internal secret for start/score submission', async () => {
  const { claim } = await offer();
  const payload = { ...claim, playerScore: 50000, targetScore: 0, forfeited: false };
  await expect(startOnlineChallenge(context(), claim)).rejects.toMatchObject({
    code: 'permission_denied',
  });
  await expect(finishOnlineChallenge(context(), payload)).rejects.toMatchObject({
    code: 'permission_denied',
  });
  await expect(
    declineOnlineChallenge({ ...context(), personId: null, authToken: null }, claim)
  ).rejects.toMatchObject({ code: 'permission_denied' });
  await expect(acknowledgeOnlineChallenge(context(), claim)).rejects.toMatchObject({
    code: 'permission_denied',
  });
  await startOnlineChallenge(context(true), claim);
  await expect(
    startOnlineChallenge(context(true), { ...claim, matchId: randomUUID() })
  ).rejects.toMatchObject({ code: 'permission_denied' });
  await expect(
    finishOnlineChallenge(context(true), { ...payload, matchId: randomUUID() })
  ).rejects.toMatchObject({ code: 'permission_denied' });
  await expect(
    finishOnlineChallenge(context(true), { ...payload, personId: credentials.personId + 999999 })
  ).rejects.toMatchObject({ code: 'not_found' });
});
