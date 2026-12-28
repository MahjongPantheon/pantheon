/* This file is part of Pantheon. SPDX-License-Identifier: GPL-3.0-or-later */

import { test } from './utils/addon-test';
import { canvasUi, expect } from './utils/skadi-canvas';
import { authUi, createReturningSkadiAccounts } from './utils/skadi-auth';
import { clickInterface } from './utils/skadi-interface';
import { skadiStoreModule } from './utils/skadi-hud';

test('a saved menu preference reaches the live owner and can be changed during play', async ({
  page,
  request,
}) => {
  test.setTimeout(90000);
  const [person] = await createReturningSkadiAccounts(request, 1);
  await page.goto(process.env.SKADI_URL!);
  await authUi(page).getByLabel('Email', { exact: true }).fill(person.email);
  await authUi(page).getByLabel('Password', { exact: true }).fill(person.password);
  await authUi(page).getByRole('button', { name: 'Log in', exact: true }).click();
  const ui = canvasUi(page);
  const settings = ui.getByRole('button', { name: 'Settings', exact: true });
  const close = ui.getByRole('button', { name: 'Close settings', exact: true });
  const keep = ui.getByRole('checkbox', {
    name: 'Keep automatic winning between rounds',
    exact: true,
  });
  await expect(settings).toBeVisible({ timeout: 30000 });
  const homeEntry = await page.evaluate(() => history.state.skadiNavigation.index);
  await settings.click();
  await expect(keep).toHaveAttribute('aria-checked', 'false');
  await keep.click();
  await expect(keep).toHaveAttribute('aria-checked', 'true');
  await close.click();
  // Closing a menu modal traverses history; finish it before starting a reload.
  await expect.poll(() => page.evaluate(() => history.state.skadiNavigation.index)).toBe(homeEntry);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(settings).toBeVisible({ timeout: 30000 });
  await settings.click();
  await expect(keep).toHaveAttribute('aria-checked', 'true');
  await close.click();
  await clickInterface(page, 'common-lobby');
  await clickInterface(page, 'practice');
  await ui.getByRole('button', { name: 'Ready to play', exact: true }).click();
  const path = await skadiStoreModule(page);
  const state = () =>
    page.evaluate(async (source) => {
      const { store } = await import(source);
      const current = store.redux.getState();
      return { hand: current.currentRound.hand.length, automation: current.automation };
    }, path);
  await expect
    .poll(async () => (await state()).hand, { timeout: 30000 })
    .toBeGreaterThanOrEqual(13);
  expect((await state()).automation).toMatchObject({ keepWin: true, win: false });
  await settings.click();
  await expect(keep).toHaveAttribute('aria-checked', 'true');
  await keep.click();
  await expect.poll(async () => (await state()).automation?.keepWin).toBe(false);
  await expect(keep).toHaveAttribute('aria-checked', 'false');
  await close.click();
  await ui.getByRole('button', { name: 'Exit game', exact: true }).click();
  await expect(ui.getByRole('button', { name: 'Friendly match', exact: true })).toBeVisible();
});

test('automatic winning can persist between rounds while a new match starts with it off', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(new URL('/__scene-tests__?audio=1', process.env.SKADI_URL).href);
  await page.waitForFunction(() => !!window.__skadiSceneTest);
  await page.evaluate(() => window.__skadiSceneTest.whenIdle());
  const ui = canvasUi(page);
  const winning = ui.getByRole('button', { name: 'Automatic winning', exact: true });
  const keep = ui.getByRole('checkbox', {
    name: 'Keep automatic winning between rounds',
    exact: true,
  });
  const settings = ui.getByRole('button', { name: 'Settings', exact: true });
  const close = ui.getByRole('button', { name: 'Close settings', exact: true });
  await settings.click();
  await expect(keep).toHaveAttribute('aria-checked', 'false');
  await keep.click();
  await expect(keep).toHaveAttribute('aria-checked', 'true');
  await close.click();
  await winning.click();
  await page.evaluate(() => window.__skadiSceneTest.load('round-reset'));
  await expect(winning).toHaveAttribute('aria-pressed', 'true');
  await winning.click();
  await page.evaluate(() => window.__skadiSceneTest.load('round-reset'));
  await expect(winning).toHaveAttribute('aria-pressed', 'false');
  await winning.click();
  await settings.click();
  await keep.click();
  await close.click();
  await page.evaluate(() => window.__skadiSceneTest.load('round-reset'));
  await expect(winning).toHaveAttribute('aria-pressed', 'false');
  await settings.click();
  await keep.click();
  await close.click();
  await winning.click();
  await page.reload();
  await page.waitForFunction(() => !!window.__skadiSceneTest);
  await page.evaluate(() => window.__skadiSceneTest.whenIdle());
  await expect(winning).toHaveAttribute('aria-pressed', 'false');
  await settings.click();
  await expect(keep).toHaveAttribute('aria-checked', 'true');
});
