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

import { test } from './utils/addon-test';
import { canvasUi, expect } from './utils/skadi-canvas';
import { interfaceScreen } from './utils/skadi-interface';
import { withScreenshotsOnTestFail } from './utils/screenshots';

withScreenshotsOnTestFail();
test.use({
  addonEnabled: false,
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
  userAgent:
    'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
});
test.beforeEach(async ({ page }) => {
  await page.goto(new URL('/screen-preview?embedded=1&screen=home', process.env.SKADI_URL).href);
  await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
  await interfaceScreen(page, 'rotate');
});

test('portrait fallback prompts once per install event and hides the button after installation', async ({
  page,
}, info) => {
  const install = canvasUi(page).getByRole('button', { name: 'Install application', exact: true });
  const landscape = canvasUi(page).getByRole('button', { name: 'Use landscape', exact: true });
  await expect(install).toBeVisible();
  const first = await landscape.boundingBox();
  const second = await install.boundingBox();
  expect(second.y).toBeGreaterThan(first.y + first.height);
  expect(second.x).toBe(first.x);
  expect(second.width).toBe(first.width);
  await page.screenshot({ path: info.outputPath('portrait-install.png') });
  await page.evaluate(() => {
    const state = window as typeof window & { prompts?: number; deferred?: Event };
    state.prompts = 0;
    state.deferred = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
      prompt: async () => {
        state.prompts!++;
      },
      userChoice: Promise.resolve({ outcome: 'dismissed' }),
    });
    dispatchEvent(state.deferred);
  });
  await install.click();
  await expect
    .poll(() => page.evaluate(() => (window as typeof window & { prompts: number }).prompts))
    .toBe(1);
  expect(
    await page.evaluate(
      () => (window as typeof window & { deferred: Event }).deferred.defaultPrevented
    )
  ).toBe(true);
  await expect(install).toBeVisible();
  const instructions = page.waitForEvent('dialog').then(async (dialog) => {
    const message = dialog.message();
    await dialog.accept();
    return message;
  });
  await install.click();
  expect(await instructions).toContain('Add to Home Screen');
  await page.evaluate(() => dispatchEvent(new Event('appinstalled')));
  await expect(install).toHaveCount(0);
  await expect(landscape).toBeVisible();
  await page.setViewportSize({ width: 844, height: 390 });
  await interfaceScreen(page, 'home');
  await page.setViewportSize({ width: 390, height: 844 });
  await interfaceScreen(page, 'rotate');
  await expect(install).toHaveCount(0);
});

test('portrait fallback explains manual installation if the browser cannot provide a prompt', async ({
  page,
}) => {
  const instructions = page.waitForEvent('dialog').then(async (dialog) => {
    const message = dialog.message();
    await dialog.accept();
    return message;
  });
  await canvasUi(page).getByRole('button', { name: 'Install application', exact: true }).click();
  expect(await instructions).toBe(
    'Open your browser’s Share or main menu, then choose “Add to Home Screen” or “Install app”.'
  );
});

test('portrait fallback hides installation when launched from the home screen', async ({
  page,
}) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true }));
  await page.reload();
  await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
  await interfaceScreen(page, 'rotate');
  await expect(
    canvasUi(page).getByRole('button', { name: 'Install application', exact: true })
  ).toHaveCount(0);
  await expect(
    canvasUi(page).getByRole('button', { name: 'Use landscape', exact: true })
  ).toBeVisible();
});
