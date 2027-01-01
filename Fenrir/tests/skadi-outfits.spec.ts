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
  authUi,
  chooseLogin,
  createReturningSkadiAccounts as createTestAccounts,
} from './utils/skadi-auth';
import { test } from './utils/addon-test';
import { randomUUID } from 'node:crypto';
import { canvasUi, expect } from './utils/skadi-canvas';
import { interfaceControls } from './utils/skadi-interface';
import { withScreenshotsOnTestFail } from './utils/screenshots';
import {
  OnlineTicketResultJSON,
  GetPlayerCharactersResponseJSON,
  OnlineCharacterCollectionJSON,
  RecordOnlineSessionResponseJSON,
} from '../../Common/tsclients/proto/frey.pb';

withScreenshotsOnTestFail();

test('gems earned from real tickets unlock persistent outfits visible in public player profiles', async ({
  page,
  request,
}) => {
  test.setTimeout(180000);
  await page.setViewportSize({ width: 1280, height: 768 });
  const people = await createTestAccounts(request, 4);
  const [person] = people;
  const frey = process.env.FREY_URL + '/v2/common.Frey/';
  const authorization = await request.post(frey + 'Authorize', {
    data: { email: person.email, password: person.password },
  });
  await expect(authorization).toBeOK();
  const auth = await authorization.json();
  const headers = { 'X-Current-Person-Id': String(person.id), 'X-Auth-Token': auth.authToken };
  const catalog = await request.post(frey + 'GetOnlineCharacters', { headers, data: {} });
  await expect(catalog).toBeOK();
  let collection = OnlineCharacterCollectionJSON.decode(await catalog.text());
  const silver = collection.ticketOffers.find((offer) => offer.type === 'SILVER');
  expect(silver).toBeDefined();
  const maxDraws = 20;
  // Fund every possible one-gem draw so random challenge offers cannot exhaust the wallet.
  const ticketBudget = silver!.price * maxDraws;
  let coins = 0;
  // Earn coins through the trusted settlement contract, then collect ticket gems.
  // Character offers are declined for their existing two-gem reward.
  expect(process.env.INTERNAL_QUERY_SECRET).toBeTruthy();
  for (let session = 0; coins < ticketBudget && session < 100; session++) {
    const response = await request.post(frey + 'RecordOnlineSession', {
      headers: { 'X-Internal-Query-Secret': process.env.INTERNAL_QUERY_SECRET! },
      data: {
        matchId: 'outfit-test-' + randomUUID(),
        lobbyId: 0,
        players: people.map((player, index) => ({
          personId: player.id,
          startingScore: 25000,
          finalScore: [125000, -5000, -10000, -10000][index],
        })),
      },
    });
    await expect(response).toBeOK();
    const funded = RecordOnlineSessionResponseJSON.decode(await response.text()).changes.find(
      (change) => change.personId === person.id
    )!.coinsAfter;
    expect(funded).toEqual(expect.any(Number));
    coins = funded!;
  }
  expect(coins).toBeGreaterThanOrEqual(ticketBudget);
  for (let draw = 0; collection.gems < 20 && draw < maxDraws; draw++) {
    const bought = await request.post(frey + 'BuyOnlineTicket', {
      headers,
      data: { type: 'SILVER', requestId: randomUUID() },
    });
    await expect(bought).toBeOK();
    const spent = await request.post(frey + 'SpendOnlineTicket', {
      headers,
      data: { type: 'SILVER', requestId: randomUUID() },
    });
    await expect(spent).toBeOK();
    const result = OnlineTicketResultJSON.decode(await spent.text());
    collection = result.collection;
    if (result.characterChallenge) {
      expect(result.awardedGems).toBe(0);
      const data = { challengeId: result.characterChallenge.id };
      await expect(
        await request.post(frey + 'DeclineOnlineCharacterChallenge', { headers, data })
      ).toBeOK();
      await expect(
        await request.post(frey + 'AcknowledgeOnlineCharacterChallenge', { headers, data })
      ).toBeOK();
      const refreshed = await request.post(frey + 'GetOnlineCharacters', { headers, data: {} });
      await expect(refreshed).toBeOK();
      collection = OnlineCharacterCollectionJSON.decode(await refreshed.text());
    } else expect(result.awardedGems).toBe(1);
  }
  // A final two-gem reward may leave one extra gem; give it to the other starter.
  if (collection.gems > 20) {
    const extra = await request.post(frey + 'ContributeOnlineOutfit', {
      headers,
      data: { characterId: 'female2', amount: 1, requestId: randomUUID() },
    });
    await expect(extra).toBeOK();
    collection = OnlineCharacterCollectionJSON.decode(await extra.text());
  }
  expect(collection.gems).toBe(20);
  const initialOwned = collection.ownedCharacterIds.length;
  const ui = canvasUi(page);
  await page.goto(process.env.SKADI_URL!);
  await chooseLogin(page);
  await authUi(page).getByLabel('Email', { exact: true }).fill(person.email);
  await authUi(page).getByLabel('Password', { exact: true }).fill(person.password);
  await authUi(page).getByRole('button', { name: 'Log in', exact: true }).click();
  await expect
    .poll(async () => (await interfaceControls(page)).some((c) => c.name === 'coin-count'))
    .toBe(true);
  expect((await interfaceControls(page)).some((c) => c.name === 'gem-count')).toBe(true);
  await ui.getByRole('button', { name: 'My team', exact: true }).click();
  const dialog = ui.getByRole('dialog', { name: 'Your team', exact: true });
  const gems = async () =>
    (await interfaceControls(page)).find((c) => c.name === 'gem-count-label')?.text;
  const portrait = async () =>
    (await interfaceControls(page)).find((c) => c.name === 'menu-portrait')?.source;
  await expect.poll(gems).toBe('20');
  await expect(dialog.getByRole('button', { name: 'Offer a present', exact: true })).toBeVisible();
  await page.screenshot({ path: test.info().outputPath('outfit-unlock.png') });
  for (let remaining = 20; remaining > 0; remaining--) {
    const contributionResponse = page.waitForResponse((response) =>
      response.url().endsWith('/ContributeOnlineOutfit')
    );
    await dialog.getByRole('button', { name: 'Offer a present', exact: true }).click();
    await contributionResponse;
    await expect.poll(gems).toBe(String(remaining - 1));
  }
  await expect(dialog.getByRole('button', { name: 'Change outfit', exact: true })).toBeVisible();
  await expect.poll(gems).toBe('0');
  await expect.poll(portrait).toContain('female1_bond.avif');
  await expect
    .poll(async () =>
      (await interfaceControls(page)).some((c) => c.source?.includes('female1_bondAvatar.avif'))
    )
    .toBe(true);
  // Public lookup from a different client exposes the equipped outfit, but no balances.
  const publicChoice = async () => {
    const response = await request.post(frey + 'GetPlayerCharacters', {
      data: { personIds: [person.id] },
    });
    await expect(response).toBeOK();
    return GetPlayerCharactersResponseJSON.decode(await response.text()).players[0];
  };
  expect(await publicChoice()).toEqual({
    personId: person.id,
    characterId: 'female1',
    bondOutfit: true,
    bondUnlocked: true,
  });
  await page.screenshot({ path: test.info().outputPath('bond-outfit-equipped.png') });
  await page.reload();
  await ui.getByRole('button', { name: 'My team', exact: true }).click();
  await expect.poll(portrait).toContain('female1_bond.avif');
  await expect.poll(gems).toBe('0');
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(dialog.getByRole('button', { name: 'Change outfit', exact: true })).toBeInViewport();
  await page.screenshot({ path: test.info().outputPath('bond-outfit-small-landscape.png') });
  await dialog.getByRole('button', { name: 'Change outfit', exact: true }).click();
  await expect.poll(portrait).toContain('female1.avif');
  expect(await publicChoice()).toEqual({
    personId: person.id,
    characterId: 'female1',
    bondOutfit: false,
    bondUnlocked: true,
  });
  const saved = await request.post(frey + 'GetOnlineCharacters', { headers, data: {} });
  await expect(saved).toBeOK();
  const persisted = OnlineCharacterCollectionJSON.decode(await saved.text());
  expect(persisted).toMatchObject({
    gems: 0,
    unlockedBondCharacterIds: ['female1'],
    activeBondCharacterIds: [],
  });
  expect(persisted.ownedCharacterIds).toHaveLength(initialOwned);
  await dialog.getByRole('button', { name: 'Back', exact: true }).click();
  await expect.poll(() => page.evaluate(() => window.__skadiUi.state().screen)).toBe('home');
  await expect.poll(() => page.evaluate(() => history.state.skadiNavigation.index)).toBe(1);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await ui.getByRole('button', { name: 'My team', exact: true }).click();
  await expect.poll(portrait).toContain('female1.avif');
  await expect(dialog.getByRole('button', { name: 'Change outfit', exact: true })).toBeVisible();
  const secondName = 'Midori Hayase';
  await dialog.getByRole('button', { name: 'View ' + secondName, exact: true }).click();
  await expect(dialog.getByRole('button', { name: 'Offer a present', exact: true })).toBeDisabled();
});
