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
import {
  OnlineCharacterCollection,
  OnlineShopCollection,
  ContributeOnlineOutfitPayload,
} from '../../Common/tsclients/proto/frey.pb';
import { canvasUi, expect } from './utils/skadi-canvas';
import { clickInterface, interfaceControls, interfaceScreen } from './utils/skadi-interface';

test('gives one gem directly, disables at zero balance and unlocks the outfit with the final gem', async ({
  page,
  request,
}, info) => {
  test.setTimeout(120_000);
  page.on('pageerror', (error) => console.error(error.message));
  const [person] = await createTestAccounts(request, 1);
  let collection = OnlineCharacterCollection.initialize({
    characters: [{ id: 'female1' }, { id: 'female2' }],
    selectedCharacterId: 'female1',
    ownedCharacterIds: ['female1', 'female2'],
    gems: 2,
    outfitPrice: 20,
    outfitProgress: [
      { characterId: 'female1', spentGems: 17 },
      { characterId: 'female2', spentGems: 0 },
    ],
  });
  const contributions: ContributeOnlineOutfitPayload[] = [];
  // Both endpoints expose the same wallet; keep the mocked balance consistent
  // when the login screen refreshes the shop and character collection in parallel.
  await page.route('**/common.Frey/GetOnlineShop', (route) =>
    route.fulfill({
      contentType: 'application/protobuf',
      body: Buffer.from(
        OnlineShopCollection.encode(OnlineShopCollection.initialize({ gems: collection.gems }))
      ),
    })
  );
  await page.route('**/common.Frey/GetOnlineCharacters', (route) =>
    route.fulfill({
      contentType: 'application/protobuf',
      body: Buffer.from(OnlineCharacterCollection.encode(collection)),
    })
  );
  await page.route('**/common.Frey/ContributeOnlineOutfit', async (route) => {
    const payload = ContributeOnlineOutfitPayload.decode(route.request().postDataBuffer()!);
    contributions.push(payload);
    const progress = collection.outfitProgress.find(
      (item) => item.characterId === payload.characterId
    )!;
    progress.spentGems += payload.amount;
    collection.gems -= payload.amount;
    if (progress.spentGems === 20) {
      collection.unlockedBondCharacterIds = [payload.characterId];
      collection.activeBondCharacterIds = [payload.characterId];
    }
    await route.fulfill({
      contentType: 'application/protobuf',
      body: Buffer.from(OnlineCharacterCollection.encode(collection)),
    });
  });
  await page.setViewportSize({ width: 1280, height: 768 });
  await page.goto(process.env.SKADI_URL!);
  await expect
    .poll(() => page.evaluate(() => window.__skadiUi?.state().screen), { timeout: 30_000 })
    .toBe('login');
  const ui = canvasUi(page);
  await chooseLogin(page);
  await authUi(page).getByLabel('Email', { exact: true }).fill(person.email);
  await authUi(page).getByLabel('Password', { exact: true }).fill(person.password);
  await clickInterface(page, 'login-submit');
  await interfaceScreen(page, 'home');
  await clickInterface(page, 'characters-open');
  await interfaceScreen(page, 'characters');
  const control = async (name: string) =>
    (await interfaceControls(page)).find((item) => item.name === name)!;
  const outfit = await control('character-outfit');
  const name = await control('character-name');
  const gemIcon = (await control('character-outfit-icon')).source;
  expect(gemIcon).toBe((await control('gem-icon')).source);
  expect(outfit.enabled).toBe(true);
  expect(outfit.bounds.width).toBeCloseTo(400, 0);
  expect(outfit.bounds.height).toBeCloseTo(60, 0);
  expect(outfit.metadata).toMatchObject({ value: 17, maximum: 20 });
  const story = await control('character-history');
  expect(outfit.bounds.y).toBeGreaterThan(name.bounds.y + name.bounds.height);
  expect(Math.abs(outfit.bounds.x - name.bounds.x)).toBeLessThanOrEqual(1);
  expect(Math.abs(outfit.bounds.y - story.bounds.y - story.bounds.height - 16)).toBeLessThanOrEqual(
    1
  );
  const obsolete = [
    'character-contribute',
    'character-outfit-progress',
    'character-outfit-progress-action',
    'outfit-funding',
  ];
  expect((await interfaceControls(page)).some((item) => obsolete.includes(item.name))).toBe(false);
  const contribute = ui.getByRole('button', { name: 'Offer a present', exact: true });
  await expect(contribute).toBeEnabled();
  await page.screenshot({ path: info.outputPath('locked-outfit-header.png') });
  await contribute.focus();
  await contribute.press('Enter');
  await expect
    .poll(async () => (await control('outfit-progress-female1')).metadata?.value)
    .toBe(18);
  await expect(ui.getByRole('dialog', { name: 'Contribute gems', exact: true })).toHaveCount(0);
  expect((await control('character-outfit')).metadata?.value).toBe(18);
  const fill = (await control('character-outfit-fill')).bounds;
  const background = (await control('character-outfit-label')).bounds;
  expect(fill.width / background.width).toBeCloseTo(18 / 20, 2);
  await page.screenshot({ path: info.outputPath('partially-funded-outfit.png') });
  expect((await control('outfit-progress-female2')).metadata?.value).toBe(0);
  expect(contributions[0].amount).toBe(1);
  expect(collection.gems).toBe(1);
  await contribute.click();
  await expect(contribute).toBeDisabled();
  expect(collection.gems).toBe(0);
  expect((await control('character-outfit')).metadata?.value).toBe(19);
  await page.reload();
  await expect(ui.getByRole('button', { name: 'My team', exact: true })).toBeVisible({
    timeout: 30_000,
  });
  await clickInterface(page, 'characters-open');
  await expect
    .poll(async () => (await control('outfit-progress-female1')).metadata?.value)
    .toBe(19);
  await expect(contribute).toBeDisabled();
  // Simulate gems earned later; the previous character-specific contribution stays spent.
  collection = { ...collection, gems: 1 };
  await page.reload();
  await expect(ui.getByRole('button', { name: 'My team', exact: true })).toBeVisible({
    timeout: 30_000,
  });
  await clickInterface(page, 'characters-open');
  await expect(contribute).toBeEnabled();
  await clickInterface(page, 'character-outfit');
  await expect
    .poll(async () => (await control('outfit-progress-female1')).metadata?.value)
    .toBe(20);
  await expect(ui.getByRole('button', { name: 'Change outfit', exact: true })).toBeVisible();
  expect((await control('character-outfit')).enabled).toBe(true);
  expect((await control('character-outfit-icon')).source).not.toBe(gemIcon);
  expect((await control('character-outfit')).metadata?.value).toBe(20);
  await expect(contribute).toHaveCount(0);
  expect((await interfaceControls(page)).some((item) => item.name === 'character-contribute')).toBe(
    false
  );
  expect(collection.gems).toBe(0);
  expect(contributions.map((item) => item.amount)).toEqual([1, 1, 1]);
  expect(new Set(contributions.map((item) => item.requestId)).size).toBe(3);
  await page.screenshot({ path: info.outputPath('funded-outfit.png') });
});
