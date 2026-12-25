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
import { test, addonContext } from './utils/addon-test';
import { type Page } from '@playwright/test';
import { createReturningSkadiAccounts as createTestAccounts } from './utils/skadi-auth';
import { canvasUi, expect } from './utils/skadi-canvas';
import { withScreenshotsOnTestFail } from './utils/screenshots';
import { skadiStoreModule } from './utils/skadi-hud';

withScreenshotsOnTestFail();

async function cafeReady(page: Page) {
  const path = await skadiStoreModule(page);
  await expect
    .poll(() =>
      page.evaluate(async (modulePath) => {
        const { store } = await import(modulePath);
        return store.redux.getState().lobby?.current;
      }, path)
    )
    .toBe(0);
}

async function profile(page: Page, account: { email: string; password: string }) {
  await page.goto(`${process.env.FORSETI_URL}/profile/login`);
  await page.getByTestId('forseti-login-email').fill(account.email);
  await page.getByTestId('forseti-login-password').fill(account.password);
  await page.getByTestId('forseti-login-submit').click();
  await page.waitForURL((url) => url.pathname !== '/profile/login');
  await page.goto(`${process.env.FORSETI_URL}/profile/manage`);
  await page.getByRole('tab', { name: 'Nicknames', exact: true }).click();
  await expect(page.getByTestId('forseti-profile-manage-nickname')).toBeEditable();
  await expect(page.getByTestId('forseti-profile-manage-title')).not.toHaveValue('');
}

test('AUTH-006: unique Unicode nicknames persist in Forseti and appear in Skadi', async ({
  page,
  browser,
  context,
  request,
}) => {
  test.setTimeout(180_000);
  const [first, second] = await createTestAccounts(request, 2);
  const nickname = '雀' + randomUUID().replaceAll('-', '').slice(0, 11);
  await profile(page, first);
  const field = page.getByTestId('forseti-profile-manage-nickname');
  await expect(field).toHaveValue('');
  await field.fill('界'.repeat(13));
  await page.getByTestId('forseti-profile-save').click();
  await expect(page.getByText('Nickname cannot be longer than 12 characters')).toBeVisible();
  await field.fill(` ${nickname} `);
  const saved = page.waitForResponse((response) => response.url().endsWith('/UpdatePersonalInfo'));
  await page.getByTestId('forseti-profile-save').click();
  expect((await saved).ok()).toBe(true);
  await page.reload();
  await page.getByRole('tab', { name: 'Nicknames', exact: true }).click();
  await expect(page.getByLabel('Little Sparrow nickname', { exact: true })).toBeVisible();
  await expect(field).toHaveValue(nickname);
  await expect(page.getByTestId('forseti-profile-manage-title')).toHaveValue(first.title);
  await page.screenshot({ path: test.info().outputPath('profile-nickname.png') });

  // Forseti and Skadi share the normal sign-in cookies.
  const skadi = await context.newPage();
  await skadi.setViewportSize({ width: 960, height: 720 });
  await skadi.goto(process.env.SKADI_URL!);
  await canvasUi(skadi).getByRole('button', { name: 'Common lobby', exact: true }).click();
  await cafeReady(skadi);
  await expect(canvasUi(skadi).getByText(nickname, { exact: true })).toBeVisible();
  await expect(canvasUi(skadi).getByText(first.title, { exact: true })).toHaveCount(0);
  await expect(canvasUi(skadi).getByLabel('Message', { exact: true })).toHaveCount(0);
  await skadi.screenshot({ path: test.info().outputPath('lobby-nickname.png') });
  await canvasUi(skadi).getByRole('button', { name: 'Play with AI', exact: true }).click();
  await expect(canvasUi(skadi).getByRole('group', { name: 'Game HUD' })).toBeVisible({
    timeout: 90_000,
  });
  await expect(canvasUi(skadi).getByText(nickname, { exact: true })).toBeVisible();
  await skadi.screenshot({ path: test.info().outputPath('table-nickname.png') });
  await skadi.close();

  const otherContext = await addonContext(browser, { viewport: { width: 960, height: 720 } });
  try {
    const other = await otherContext.newPage();
    await profile(other, second);
    await other.getByTestId('forseti-profile-manage-nickname').fill(nickname.toUpperCase());
    await other.getByTestId('forseti-profile-save').click();
    await expect(other.getByText('This nickname is already taken')).toBeVisible();
    await other.reload();
    await expect(other.getByTestId('forseti-profile-manage-nickname')).toHaveValue('');
    const unnamed = await otherContext.newPage();
    await unnamed.goto(process.env.SKADI_URL!);
    await canvasUi(unnamed).getByRole('button', { name: 'Common lobby', exact: true }).click();
    await cafeReady(unnamed);
    await expect(canvasUi(unnamed).getByText('NoName', { exact: true })).toBeVisible();
    await expect(canvasUi(unnamed).getByText(second.title, { exact: true })).toHaveCount(0);
  } finally {
    await otherContext.close();
  }
});
