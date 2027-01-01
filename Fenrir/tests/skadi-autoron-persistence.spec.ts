/* This file is part of Pantheon. SPDX-License-Identifier: GPL-3.0-or-later */

import { test } from './utils/addon-test';
import { canvasUi, expect } from './utils/skadi-canvas';
import { authUi, chooseLogin, createReturningSkadiAccounts } from './utils/skadi-auth';
import { clickInterface } from './utils/skadi-interface';
import { skadiStoreModule } from './utils/skadi-hud';

test('automatic winning belongs to the live game, survives reconnect, and starts off in the next game', async ({
  page,
  request,
}) => {
  test.setTimeout(120000);
  await page.addInitScript(() => localStorage.setItem('skadi.keepAutomaticWin', 'true'));
  const [person] = await createReturningSkadiAccounts(request, 1);
  await page.goto(process.env.SKADI_URL!);
  await chooseLogin(page);
  await authUi(page).getByLabel('Email', { exact: true }).fill(person.email);
  await authUi(page).getByLabel('Password', { exact: true }).fill(person.password);
  await authUi(page).getByRole('button', { name: 'Log in', exact: true }).click();
  const ui = canvasUi(page);
  const settings = ui.getByRole('button', { name: 'Settings', exact: true });
  const close = ui.getByRole('button', { name: 'Close settings', exact: true });
  const removed = ui.getByRole('checkbox', {
    name: 'Keep automatic winning between rounds',
    exact: true,
  });
  const winning = ui.getByRole('button', { name: 'Automatic winning', exact: true });
  await expect(settings).toBeVisible({ timeout: 30000 });
  await settings.click();
  await expect(removed).toHaveCount(0);
  await close.click();
  await expect(ui.getByRole('dialog', { name: 'Game settings', exact: true })).toBeHidden();
  const start = async () => {
    await clickInterface(page, 'common-lobby');
    await clickInterface(page, 'practice');
    await ui.getByRole('button', { name: 'Ready to play', exact: true }).click();
  };
  await start();
  let path = await skadiStoreModule(page);
  const state = () =>
    page.evaluate(async (source) => {
      const { store } = await import(source);
      const current = store.redux.getState();
      return {
        hand: current.currentRound.hand.length,
        automation: current.automation,
        matchId: current.currentMatchId,
      };
    }, path);
  await expect
    .poll(async () => (await state()).hand, { timeout: 30000 })
    .toBeGreaterThanOrEqual(13);
  expect((await state()).automation?.win).toBe(false);
  const firstGame = (await state()).matchId;
  await winning.click();
  await expect.poll(async () => (await state()).automation?.win).toBe(true);
  await page.reload({ waitUntil: 'domcontentloaded' });
  path = await skadiStoreModule(page);
  await expect.poll(async () => (await state()).automation?.win, { timeout: 30000 }).toBe(true);
  expect((await state()).matchId).toBe(firstGame);
  await expect(winning).toHaveAttribute('aria-pressed', 'true');
  await settings.click();
  await expect(removed).toHaveCount(0);
  await close.click();
  await ui.getByRole('button', { name: 'Exit game', exact: true }).click();
  await expect(ui.getByRole('button', { name: 'Friendly match', exact: true })).toBeVisible();
  await start();
  await expect
    .poll(async () => (await state()).hand, { timeout: 30000 })
    .toBeGreaterThanOrEqual(13);
  expect((await state()).matchId).not.toBe(firstGame);
  expect((await state()).automation?.win).toBe(false);
  await expect(winning).toHaveAttribute('aria-pressed', 'false');
  await ui.getByRole('button', { name: 'Exit game', exact: true }).click();
});

test('automatic winning remembers on and off choices between rounds without a retention setting', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(new URL('/__scene-tests__?audio=1', process.env.SKADI_URL).href);
  await page.waitForFunction(() => !!window.__skadiSceneTest);
  await page.evaluate(() => window.__skadiSceneTest.whenIdle());
  const ui = canvasUi(page);
  const winning = ui.getByRole('button', { name: 'Automatic winning', exact: true });
  await winning.click();
  await page.evaluate(() => window.__skadiSceneTest.load('round-reset'));
  await expect(winning).toHaveAttribute('aria-pressed', 'true');
  await winning.click();
  await page.evaluate(() => window.__skadiSceneTest.load('round-reset'));
  await expect(winning).toHaveAttribute('aria-pressed', 'false');
  await winning.click();
  await page.reload();
  await page.waitForFunction(() => !!window.__skadiSceneTest);
  await page.evaluate(() => window.__skadiSceneTest.whenIdle());
  await expect(winning).toHaveAttribute('aria-pressed', 'false');
});
