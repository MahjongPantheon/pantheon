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
import { expect } from './utils/skadi-canvas';
import { clickInterface, interfaceControls, interfaceScreen } from './utils/skadi-interface';
import { skadiStoreModule } from './utils/skadi-hud';

test('browser Back closes windows, navigates menus and keeps an active game on the same URL', async ({
  page,
  request,
}) => {
  test.setTimeout(120_000);
  const [person] = await createTestAccounts(request, 1);
  await page.setViewportSize({ width: 1280, height: 768 });
  await page.goto(process.env.SKADI_URL!);
  await expect
    .poll(() => page.evaluate(() => window.__skadiUi?.state().screen), { timeout: 30_000 })
    .toBe('login');
  await interfaceScreen(page, 'login');
  const url = page.url();
  await chooseLogin(page);
  await authUi(page).getByLabel('Email', { exact: true }).fill(person.email);
  await authUi(page).getByLabel('Password', { exact: true }).fill(person.password);
  await clickInterface(page, 'login-submit');
  await interfaceScreen(page, 'home');
  await clickInterface(page, 'common-lobby');
  await interfaceScreen(page, 'lobby');
  await clickInterface(page, 'characters-open');
  await interfaceScreen(page, 'characters');
  // Settings is available from the lobby; the team screen omits it.
  await page.evaluate(() => history.back());
  await interfaceScreen(page, 'lobby');
  await clickInterface(page, 'game-settings');
  const visible = async (name: string) =>
    (await interfaceControls(page)).find((control) => control.name === name)!.visible;
  const back = async () => {
    await page.evaluate(() => window.__skadiUi.frame());
    await page.evaluate(() => history.back());
  };
  await back();
  await expect.poll(() => visible('game-settings-screen')).toBe(false);
  await expect
    .poll(
      async () =>
        (await interfaceControls(page)).find((control) => control.name === 'menu-portrait')!.alpha
    )
    .toBe(1);
  await clickInterface(page, 'characters-open');
  await interfaceScreen(page, 'characters');
  const portrait = (await interfaceControls(page)).find(
    (control) => control.name === 'character-portrait-open'
  )!.bounds;
  await page.mouse.click(portrait.x + portrait.width * 0.65, portrait.y + 80);
  await expect.poll(() => visible('portrait-viewer')).toBe(true);
  await back();
  await expect.poll(() => visible('portrait-viewer')).toBe(false);
  await interfaceScreen(page, 'characters');
  await back();
  await interfaceScreen(page, 'lobby');
  await back();
  await interfaceScreen(page, 'home');
  await page.evaluate(() => history.forward());
  await interfaceScreen(page, 'lobby');
  expect(page.url()).toBe(url);
  await clickInterface(page, 'practice');
  await expect(page.locator('.gameTable canvas')).toBeVisible({ timeout: 30_000 });
  const path = await skadiStoreModule(page);
  const match = () =>
    page.evaluate(
      async (source) => (await import(source)).store.redux.getState().currentMatchId,
      path
    );
  const id = await match();
  expect(id).toBeTruthy();
  for (let count = 0; count < 3; count++) {
    await page.evaluate(() => history.back());
    await page.evaluate(() => window.__skadiUi.frame());
    await expect.poll(match).toBe(id);
    expect(page.url()).toBe(url);
    await expect(page.locator('.gameTable canvas')).toBeVisible();
  }
});
