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

import { test, addonContext } from './utils/addon-test';
import { authUi, chooseLogin, createReturningSkadiAccounts } from './utils/skadi-auth';
import { canvasUi, expect } from './utils/skadi-canvas';
import { interfaceScreen } from './utils/skadi-interface';
import { OnlineMessage, OnlineMessagesResponse } from '../../Common/tsclients/proto/frey.pb';

for (const [device, userAgent, width, height] of [
  [
    'Chrome phone',
    'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
    812,
    375,
  ],
  [
    'Chrome tablet',
    'Mozilla/5.0 (Linux; Android 14; Pixel Tablet) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    1280,
    800,
  ],
] as const) {
  for (const loginFirst of [true, false]) {
    // Case: ../testcases/skadi-113-mobile-mail.md
    test(`SKADI-113: ${device} keeps Mail open after Use landscape ${loginFirst ? 'after' : 'before'} login`, async ({
      browser,
      request,
    }, info) => {
      test.setTimeout(60_000);
      const [person] = await createReturningSkadiAccounts(request, 1);
      const context = await addonContext(
        browser,
        {
          userAgent,
          hasTouch: true,
          isMobile: true,
          viewport: { width, height },
          screen: { width, height },
        },
        false
      );
      await context.addInitScript(() => {
        Object.defineProperty(navigator, 'platform', { value: 'Linux armv8l' });
        Object.defineProperty(navigator, 'maxTouchPoints', { value: 5 });
      });
      try {
        const page = await context.newPage();
        const errors: string[] = [];
        page.on('pageerror', (error) => errors.push(error.message));
        const message = OnlineMessage.initialize({
          id: 2000000001,
          subject: 'Mobile mail',
          body: `The selected message remains open.\n**Formatted text**\n![Message image](${new URL('/assets/gem.svg', process.env.SKADI_URL).href})`,
          sentAt: new Date().toISOString(),
          resources: { coins: 125, gems: 0, silverTickets: 0, goldTickets: 0 },
        });
        let opens = 0;
        await page.route('**/common.Frey/GetOnlineMessages', (route) =>
          route.fulfill({
            contentType: 'application/protobuf',
            body: Buffer.from(
              OnlineMessagesResponse.encode({
                messages: [{ ...message, body: '' }],
                nextBeforeId: 0,
              })
            ),
          })
        );
        await page.route('**/common.Frey/OpenOnlineMessage', (route) => {
          opens++;
          return route.fulfill({
            contentType: 'application/protobuf',
            body: Buffer.from(OnlineMessage.encode({ ...message, read: true })),
          });
        });
        await page.goto(process.env.SKADI_URL!);
        const login = async () => {
          await interfaceScreen(page, 'login');
          await chooseLogin(page);
          await authUi(page).getByLabel('Email', { exact: true }).fill(person.email);
          await authUi(page).getByLabel('Password', { exact: true }).fill(person.password);
          await authUi(page).getByTestId('forseti-login-submit').click();
          await interfaceScreen(page, 'home');
        };
        if (loginFirst) await login();
        else await interfaceScreen(page, 'login');
        const ui = canvasUi(page);
        const canvas = page.locator('.applicationCanvas');
        const original = await canvas.elementHandle();
        await canvas.evaluate((element) => {
          element.dataset.contextLosses = '0';
          element.addEventListener('webglcontextlost', () => {
            element.dataset.contextLosses = String(Number(element.dataset.contextLosses) + 1);
          });
        });
        const tap = async (label: string) => {
          const button = ui.getByRole('button', { name: label, exact: true });
          await expect(button).toBeInViewport();
          const bounds = await button.boundingBox();
          await page.touchscreen.tap(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
        };
        const session = await context.newCDPSession(page);
        const rotate = (landscape: boolean) =>
          session.send('Emulation.setDeviceMetricsOverride', {
            width: landscape ? width : height,
            height: landscape ? height : width,
            screenWidth: landscape ? width : height,
            screenHeight: landscape ? height : width,
            deviceScaleFactor: 1,
            mobile: true,
            screenOrientation: {
              type: landscape ? 'landscapePrimary' : 'portraitPrimary',
              angle: landscape ? 90 : 0,
            },
          });
        await rotate(false);
        const prompt = ui.getByRole('dialog', {
          name: 'Landscape orientation required',
          exact: true,
        });
        await expect(prompt).toBeVisible();
        await tap('Use landscape');
        await expect.poll(() => page.evaluate(() => !!document.fullscreenElement)).toBe(true);
        await rotate(true);
        await expect(prompt).toHaveCount(0);
        if (!loginFirst) await login();
        await interfaceScreen(page, 'home');
        await tap('Mail');
        await interfaceScreen(page, 'messages');
        await tap('Mobile mail');
        await expect(
          ui.getByText('The selected message remains open.', { exact: true })
        ).toBeInViewport();
        await expect(ui.getByRole('img', { name: 'Message image', exact: true })).toBeInViewport();
        await expect(prompt).toHaveCount(0);
        await interfaceScreen(page, 'messages');
        expect(opens).toBe(1);
        expect(await page.evaluate(() => !!document.fullscreenElement)).toBe(true);
        await tap('Back');
        await interfaceScreen(page, 'home');
        await tap('Mail');
        await interfaceScreen(page, 'messages');
        await tap('Mobile mail');
        await expect(
          ui.getByText('The selected message remains open.', { exact: true })
        ).toBeInViewport();
        expect(opens).toBe(1);
        await rotate(false);
        await expect(prompt).toBeVisible();
        await rotate(true);
        await expect(prompt).toHaveCount(0);
        await interfaceScreen(page, 'messages');
        await expect(
          ui.getByText('The selected message remains open.', { exact: true })
        ).toBeInViewport();
        expect(await page.evaluate(() => !!document.fullscreenElement)).toBe(true);
        expect(
          await original.evaluate(
            (element) => document.querySelector('.applicationCanvas') === element
          )
        ).toBe(true);
        await expect(canvas).toHaveAttribute('data-context-losses', '0');
        expect(errors).toEqual([]);
        await page.screenshot({ path: info.outputPath('mobile-mail-landscape.png') });
        await session.detach();
      } finally {
        await context.close();
      }
    });
  }
}
