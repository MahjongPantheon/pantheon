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

import { authUi, createReturningSkadiAccounts as createTestAccounts } from './utils/skadi-auth';
import { test, addonContext } from './utils/addon-test';
import { expect, type BrowserContext } from '@playwright/test';
import { canvasUi, expect as canvasExpect } from './utils/skadi-canvas';
import { interfaceScreen } from './utils/skadi-interface';

const android =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
const ipad =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15';
const windows =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const options = {
  userAgent: android,
  hasTouch: true,
  isMobile: true,
  viewport: { width: 1100, height: 700 },
};

test.beforeEach(async ({ request }) => {
  const app = await request.get(process.env.SKADI_URL!);
  test.skip(
    !(await app.text()).includes('/@vite/client'),
    'Requires development screen inspection'
  );
});

for (const [name, userAgent, platform, mobile] of [
  ['Android phone', android, 'Linux armv8l', true],
  ['iPad desktop mode', ipad, 'MacIntel', true],
  ['Windows touch laptop', windows, 'Win32', false],
] as const)
  test(`${name}: common lobby actions and event chat follow the device type`, async ({
    browser,
  }) => {
    test.setTimeout(60000);
    const context = await addonContext(browser, { ...options, userAgent, isMobile: mobile });
    await context.addInitScript((value) => {
      Object.defineProperty(navigator, 'platform', { value });
      Object.defineProperty(navigator, 'maxTouchPoints', { value: 5 });
    }, platform);
    try {
      const page = await context.newPage();
      await page.goto(process.env.SKADI_URL!);
      const ui = canvasUi(page);
      await canvasExpect(
        authUi(page).getByRole('button', { name: 'Play anonymously', exact: true })
      ).toBeVisible({ timeout: 30000 });
      await authUi(page).getByRole('button', { name: 'Play anonymously', exact: true }).click();
      await interfaceScreen(page, 'lobby');
      await canvasExpect(ui.getByRole('log', { name: 'Lobby chat', exact: true })).toHaveCount(0);
      await canvasExpect(ui.getByLabel('Message', { exact: true })).toHaveCount(0);
      await canvasExpect(
        ui.getByRole('button', { name: 'Play with AI', exact: true })
      ).toBeVisible();
      await page.goto(
        new URL('/screen-preview?embedded=1&screen=event-lobby', process.env.SKADI_URL).href
      );
      await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
      await canvasExpect(ui.getByRole('log', { name: 'Lobby chat', exact: true })).toBeVisible();
      if (mobile) {
        await canvasExpect(ui.getByLabel('Message', { exact: true })).toHaveCount(0);
        expect((await ui.all()).some((control) => control.name === 'send-message')).toBe(false);
      } else await canvasExpect(ui.getByLabel('Message', { exact: true })).toBeVisible();
      expect((await ui.all()).some((control) => control.name === 'canvas-keyboard')).toBe(false);
    } finally {
      await context.close();
    }
  });

test('SKADI-064: mobile passphrases use a native password input without a custom keyboard', async ({
  browser,
}) => {
  const context = await addonContext(browser, options);
  try {
    const page = await context.newPage();
    await page.goto(process.env.SKADI_URL!);
    const form = authUi(page);
    await form.getByRole('tab', { name: 'Log in with code phrase', exact: true }).click();
    const phrase = form.getByLabel('Code phrase', { exact: true });
    await phrase.fill('CID1234567-8af84-837589d9e90f7');
    await expect(phrase).toHaveValue('CID1234567-8af84-837589d9e90f7');
    await expect(phrase).toHaveAttribute('type', 'password');
    expect((await canvasUi(page).all()).some((control) => control.name === 'canvas-keyboard')).toBe(
      false
    );
  } finally {
    await context.close();
  }
});

test('mobile email login uses an isolated Forseti iframe and returns to Skadi without a new tab', async ({
  browser,
  request,
}, info) => {
  test.setTimeout(120000);
  const [account] = await createTestAccounts(request, 1);
  const context: BrowserContext = await addonContext(browser, options);
  try {
    const page = await context.newPage();
    await page.goto(process.env.SKADI_URL!);
    const ui = canvasUi(page);
    const dialog = page.getByRole('region', { name: 'Log in', exact: true });
    await expect(dialog).toBeVisible({ timeout: 30000 });
    const form = page.frameLocator('.skadiLoginPanel iframe');
    await expect(form.getByTestId('forseti-login-email')).toBeVisible({ timeout: 30000 });
    await expect(form.locator('header, footer, nav, a')).toHaveCount(0);
    await page.evaluate(() => {
      const frame = document.querySelector<HTMLIFrameElement>('.skadiLoginPanel iframe')!;
      window.dispatchEvent(
        new MessageEvent('message', {
          origin: new URL(frame.src).origin,
          source: frame.contentWindow,
          data: { type: 'pantheon.login.complete', nonce: 'wrong' },
        })
      );
    });
    await expect(dialog).toBeVisible();
    await page.screenshot({ path: info.outputPath('isolated-login.png') });
    await form.getByTestId('forseti-login-email').fill(account.email);
    await form.getByTestId('forseti-login-password').fill(account.password);
    await form.getByTestId('forseti-login-submit').click();
    await expect(dialog).toBeHidden({ timeout: 30000 });
    await interfaceScreen(page, 'home');
    expect(context.pages()).toHaveLength(1);
    await canvasExpect(ui.getByRole('button', { name: 'Common lobby', exact: true })).toBeVisible();
  } finally {
    await context.close();
  }
});
