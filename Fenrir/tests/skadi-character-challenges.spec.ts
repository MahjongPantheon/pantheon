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

import { OnlineAccount } from '../../Common/tsclients/proto/frey.pb';
import { authUi, chooseLogin } from './utils/skadi-auth';
import { test } from './utils/addon-test';
import { type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { canvasUi, expect } from './utils/skadi-canvas';
import { skadiStoreModule } from './utils/skadi-hud';
import { interfaceScreen } from './utils/skadi-interface';
import { withScreenshotsOnTestFail } from './utils/screenshots';

withScreenshotsOnTestFail();
test.use({ viewport: { width: 1280, height: 768 } });
test.skip(!process.env.CHARACTER_CHALLENGE_FIXTURE, 'Run bash Skadi/tests/character-challenges.sh');
const hiyori = {
  request: 'I’ve put the good tea on. Let’s see which of us forgets to drink it.',
  passed: 'I did purr, didn’t I? Well, that’s a team secret now.',
  farewell: 'Stay for a cup if you like. I always warm two.',
};
type Fixture = {
  scenario: string;
  email: string;
  password: string;
  personId: number;
  challengeId: string;
  characterId: string;
};
const fixtures: Fixture[] = process.env.CHARACTER_CHALLENGE_FIXTURE
  ? JSON.parse(readFileSync(process.env.CHARACTER_CHALLENGE_FIXTURE, 'utf8'))
  : [];
test.afterEach(async ({ page }) => {
  try {
    const path = await skadiStoreModule(page);
    const leaving = await page.evaluate(async (source) => {
      const { store } = await import(source);
      const current = store.redux.getState();
      if (
        !current.currentMatchId ||
        !current.characterChallenge ||
        current.currentGame.sessionResult
      )
        return false;
      store.dispatch({ type: 'EGRESS_LEAVE_CHALLENGE' });
      return true;
    }, path);
    if (leaving)
      await expect
        .poll(() =>
          page.evaluate(
            async (source) =>
              !!(await import(source)).store.redux.getState().currentGame.sessionResult,
            path
          )
        )
        .toBe(true);
  } catch {
    /* Best effort cleanup after a failed browser assertion. */
  }
});
async function login(page: Page, scenario: string) {
  const account = fixtures.find((item) => item.scenario === scenario)!;
  await page.goto(process.env.SKADI_URL!);
  await expect(authUi(page).getByTestId('forseti-login-continue')).toBeVisible({ timeout: 30000 });
  await chooseLogin(page);
  await authUi(page).getByLabel('Email', { exact: true }).fill(account.email);
  await authUi(page).getByLabel('Password', { exact: true }).fill(account.password);
  await authUi(page).getByRole('button', { name: 'Log in', exact: true }).click();
  return account;
}
async function state(page: Page) {
  return page.evaluate(
    async (path) => {
      const { store } = await import(path);
      const current = store.redux.getState();
      return {
        matchId: current.currentMatchId,
        hand: current.currentRound.hand,
        people: current.playersDataCache,
        challenge: current.characterChallenge,
      };
    },
    await skadiStoreModule(page)
  );
}

test('a saved offer shows the declined response before its two-gem reveal and keeps the target locked', async ({
  page,
}) => {
  test.setTimeout(90000);
  let acknowledgements = 0;
  page.on('request', (request) => {
    if (request.url().endsWith('/AcknowledgeOnlineCharacterChallenge')) acknowledgements++;
  });
  await login(page, 'decline');
  const ui = canvasUi(page);
  await expect(ui.getByText(hiyori.request, { exact: true })).toBeVisible();
  await page.reload();
  await expect(ui.getByText(hiyori.request, { exact: true })).toBeVisible({ timeout: 30000 });
  await page.screenshot({ path: test.info().outputPath('challenge-offer.png') });
  await ui.getByRole('button', { name: 'Decline', exact: true }).click();
  await expect(ui.getByText(hiyori.farewell, { exact: true })).toBeVisible();
  await expect(ui.getByRole('heading', { name: 'Wishing crystals', exact: true })).toBeHidden();
  expect(acknowledgements).toBe(0);
  await page.screenshot({ path: test.info().outputPath('challenge-declined-response.png') });
  await page.reload();
  await expect(ui.getByText(hiyori.farewell, { exact: true })).toBeVisible({ timeout: 30000 });
  await expect(ui.getByRole('heading', { name: 'Wishing crystals', exact: true })).toBeHidden();
  expect(acknowledgements).toBe(0);
  await ui.getByRole('button', { name: 'Go back', exact: true }).click();
  await expect(ui.getByRole('heading', { name: 'Wishing crystals', exact: true })).toBeVisible();
  expect(acknowledgements).toBe(1);
  await expect(ui.getByRole('status', { name: 'Wishing crystals: 2', exact: true })).toHaveText(
    '2'
  );
  await expect
    .poll(() =>
      page.evaluate(
        () => window.__skadiUi.controls().find((control) => control.name === 'reward-art')?.alpha
      )
    )
    .toBe(1);
  await ui.getByRole('button', { name: 'Go back', exact: true }).click();
  await expect(ui.getByRole('button', { name: 'Common lobby', exact: true })).toBeVisible();
  const selected = await page.evaluate(() => window.__skadiUi.state().selected);
  await expect
    .poll(() =>
      page.evaluate(() => {
        const portrait = window.__skadiUi.controls().find((item) => item.name === 'menu-portrait');
        return {
          character: portrait?.metadata?.characterId,
          mirrored: portrait?.metadata?.mirrored,
          alpha: portrait?.alpha,
        };
      })
    )
    .toEqual({ character: selected, mirrored: false, alpha: 1 });
  await page.screenshot({ path: test.info().outputPath('challenge-declined.png') });
  await ui.getByRole('button', { name: 'My team', exact: true }).click();
  await expect
    .poll(async () => (await ui.all()).find((control) => control.name === 'gem-count')?.label)
    .toBe('Wishing crystals: 2');
  await expect(ui.getByRole('button', { name: 'Play as Hiyori Umezawa', exact: true })).toHaveCount(
    0
  );
  expect(await page.evaluate(() => window.__skadiUi.state().viewed)).toBe(selected);
  await ui.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(ui.getByRole('button', { name: 'Common lobby', exact: true })).toBeVisible();
});

test('the target replaces one Eidolon, reconnect resumes the same game and explicit leaving awards five gems without ratings or coins', async ({
  page,
}) => {
  test.setTimeout(120000);
  const readAccount = () =>
    page
      .waitForResponse((response) => response.url().endsWith('/GetOnlineAccount'))
      .then(async (response) => OnlineAccount.decode(await response.body()));
  const initialAccount = readAccount();
  const account = await login(page, 'forfeit');
  const ui = canvasUi(page);
  await expect(ui.getByRole('button', { name: 'Play challenge', exact: true })).toBeVisible();
  await expect(ui.getByText(hiyori.request, { exact: true })).toBeVisible();
  await ui.getByRole('button', { name: 'Play challenge', exact: true }).click();
  await expect(ui.getByRole('button', { name: 'Ready to play', exact: true })).toBeVisible({
    timeout: 30000,
  });
  const before = await state(page);
  expect(before.challenge).toMatchObject({
    id: account.challengeId,
    characterId: account.characterId,
    targetPlayer: -1,
  });
  expect(before.people[-1].characterId).toBe(account.characterId);
  expect(before.people[-2]?.characterId).toBeUndefined();
  expect(before.people[-3]?.characterId).toBeUndefined();
  for (const name of ['Hiyori Umezawa', 'Eidolon 2', 'Eidolon 3'])
    await expect(ui.getByText(name, { exact: true })).toBeVisible();
  await ui.getByRole('button', { name: 'Ready to play', exact: true }).click();
  await expect.poll(async () => (await state(page)).hand.length).toBeGreaterThanOrEqual(13);
  await page.reload();
  await expect
    .poll(async () => (await state(page)).matchId, { timeout: 30000 })
    .toBe(before.matchId);
  await expect(
    ui.getByRole('button', { name: 'Forfeit challenge · +5 crystals', exact: true })
  ).toBeVisible({ timeout: 30000 });
  const forfeit = await ui
    .getByRole('button', { name: 'Forfeit challenge · +5 crystals', exact: true })
    .boundingBox();
  const settings = await ui.getByRole('button', { name: 'Settings', exact: true }).boundingBox();
  const scale = (await page.locator('.applicationCanvas').boundingBox())!.width / 1280;
  expect(forfeit.width).toBeCloseTo(72 * scale, 0);
  expect(forfeit.height).toBeCloseTo(72 * scale, 0);
  expect(forfeit.y).toBe(settings.y);
  expect(settings.x - forfeit.x - forfeit.width).toBeCloseTo(8 * scale, 0);
  expect(
    (await ui.all()).some(
      (control) => control.role === 'text' && control.text === 'Forfeit challenge · +5 crystals'
    )
  ).toBe(false);
  await page.screenshot({ path: test.info().outputPath('challenge-table.png') });
  await ui.getByRole('button', { name: 'Forfeit challenge · +5 crystals', exact: true }).click();
  const confirmation = ui.getByRole('dialog', {
    name: 'Forfeit challenge · +5 crystals',
    exact: true,
  });
  await expect(confirmation).toBeVisible();
  await confirmation
    .getByRole('button', { name: 'Forfeit challenge · +5 crystals', exact: true })
    .click();
  await expect(ui.getByRole('button', { name: 'Return to lobby', exact: true })).toBeVisible({
    timeout: 30000,
  });
  await ui.getByRole('button', { name: 'Return to lobby', exact: true }).click();
  await expect(ui.getByText(hiyori.farewell, { exact: true })).toBeVisible();
  await page.screenshot({ path: test.info().outputPath('challenge-failed.png') });
  await ui.getByRole('button', { name: 'Go back', exact: true }).click();
  await expect(ui.getByRole('heading', { name: 'Wishing crystals', exact: true })).toBeVisible();
  await expect(ui.getByRole('status', { name: 'Wishing crystals: 5', exact: true })).toHaveText(
    '5'
  );
  await expect
    .poll(() =>
      page.evaluate(
        () => window.__skadiUi.controls().find((control) => control.name === 'reward-art')?.alpha
      )
    )
    .toBe(1);
  await ui.getByRole('button', { name: 'Go back', exact: true }).click();
  await expect(ui.getByRole('button', { name: 'Common lobby', exact: true })).toBeVisible();
  const selectedAfterLoss = await page.evaluate(() => window.__skadiUi.state().selected);
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          window.__skadiUi.controls().find((control) => control.name === 'menu-portrait')?.metadata
            ?.characterId
      )
    )
    .toBe(selectedAfterLoss);
  await ui.getByRole('button', { name: 'My team', exact: true }).click();
  await expect(ui.getByRole('dialog', { name: 'Your team', exact: true })).toBeVisible();
  await expect
    .poll(async () => (await ui.all()).find((control) => control.name === 'gem-count')?.label)
    .toBe('Wishing crystals: 5');
  await expect(ui.getByRole('button', { name: 'Play as Hiyori Umezawa', exact: true })).toHaveCount(
    0
  );
  const updatedAccount = readAccount();
  await page.reload();
  const initial = await initialAccount;
  expect(initial.coins).toBe(1234);
  expect(await updatedAccount).toMatchObject({ coins: initial.coins, rating: initial.rating });
});

test('a completed win shows the new teammate’s speech and unlocks selection', async ({ page }) => {
  test.setTimeout(90000);
  const account = await login(page, 'won');
  const ui = canvasUi(page);
  await expect(ui.getByText(hiyori.passed, { exact: true })).toBeVisible();
  const selectedBeforeWin = await page.evaluate(() => window.__skadiUi.state().selected);
  expect(selectedBeforeWin).not.toBe(account.characterId);
  await page.screenshot({ path: test.info().outputPath('challenge-won.png') });
  await ui.getByRole('button', { name: 'Go to team', exact: true }).click();
  await expect(ui.getByRole('heading', { name: 'Hiyori Umezawa', exact: true })).toBeVisible();
  expect(await page.evaluate(() => window.__skadiUi.state().viewed)).toBe(account.characterId);
  expect(await page.evaluate(() => window.__skadiUi.state().selected)).toBe(selectedBeforeWin);
  await expect(
    ui.getByRole('button', { name: 'Play as Hiyori Umezawa', exact: true })
  ).toBeEnabled();
  await ui.getByRole('button', { name: 'Play as Hiyori Umezawa', exact: true }).click();
  await expect
    .poll(() => page.evaluate(() => window.__skadiUi.state().selected))
    .toBe(account.characterId);
  expect(await page.evaluate(() => window.__skadiUi.state().viewed)).toBe(account.characterId);
  await ui.getByRole('button', { name: 'Back', exact: true }).click();
  await interfaceScreen(page, 'home');
  await ui.getByRole('button', { name: /^Wishing crystals:/ }).click();
  await interfaceScreen(page, 'shop');
  await ui.getByRole('tab', { name: 'Backgrounds', exact: true }).click();
  await expect(
    ui.getByRole('button', { name: 'View Before the lilies close', exact: true })
  ).toBeVisible();
  await expect(
    ui.getByRole('button', { name: 'View Above the cloudline', exact: true })
  ).toBeHidden();
});
