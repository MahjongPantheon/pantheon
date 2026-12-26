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

const deviceProfiles = [
  ['Android phone', android, 'Linux armv8l', true],
  ['iPad desktop mode', ipad, 'MacIntel', true],
  ['Windows touch laptop', windows, 'Win32', false],
] as const;

for (const [name, userAgent, platform, mobile, touch] of [
  ['Desktop browser', windows, 'Win32', false, false],
  ...deviceProfiles.map(
    ([device, agent, system, handheld]) => [device, agent, system, handheld, true] as const
  ),
] as const) {
  test(`${name}: portrait orientation is restricted only on phones and tablets`, async ({
    browser,
  }, info) => {
    test.setTimeout(60_000);
    const context = await addonContext(browser, {
      ...options,
      userAgent,
      isMobile: mobile,
      hasTouch: touch,
      viewport: mobile ? { width: 1100, height: 700 } : { width: 700, height: 1100 },
    });
    await context.addInitScript(
      ({ system, points }) => {
        Object.defineProperty(navigator, 'platform', { value: system });
        Object.defineProperty(navigator, 'maxTouchPoints', { value: points });
      },
      { system: platform, points: touch ? 5 : 0 }
    );
    try {
      const page = await context.newPage();
      const ui = canvasUi(page);
      const prompt = ui.getByRole('dialog', {
        name: 'Landscape orientation required',
        exact: true,
      });
      for (const screen of ['home', 'game-table']) {
        await page.goto(
          new URL(`/screen-preview?embedded=1&screen=${screen}`, process.env.SKADI_URL).href
        );
        await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true', {
          timeout: 30_000,
        });
        const canvas = page.locator('.applicationCanvas');
        const original = await canvas.elementHandle();
        await canvas.evaluate((element) => {
          element.dataset.orientationLosses = '0';
          element.addEventListener('webglcontextlost', () => {
            element.dataset.orientationLosses = String(
              Number(element.dataset.orientationLosses) + 1
            );
          });
        });
        const contents =
          screen === 'home'
            ? ui.getByRole('button', { name: 'Common lobby', exact: true })
            : ui.getByRole('group', { name: 'Game HUD', exact: true });
        await canvasExpect(contents).toBeVisible();
        for (const viewport of [
          { width: 700, height: 1100 },
          { width: 1100, height: 700 },
          { width: 700, height: 1100 },
        ]) {
          await page.setViewportSize(viewport);
          await page.evaluate(
            () =>
              new Promise<void>((resolve) => {
                requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
              })
          );
          const blocked = mobile && viewport.height > viewport.width;
          if (blocked) {
            await canvasExpect(prompt).toBeVisible();
            await expect
              .poll(() => page.evaluate(() => window.__skadiUi.state().screen))
              .toBe('rotate');
            await expect(page.locator('.gameTable canvas')).toBeHidden();
          } else {
            await canvasExpect(prompt).toHaveCount(0);
            await expect
              .poll(() => page.evaluate(() => window.__skadiUi.state().screen === 'rotate'))
              .toBe(false);
            await expect(page.locator('.gameTable canvas')).toBeVisible();
            await canvasExpect(contents).toBeVisible();
            const bounds = (await canvas.boundingBox())!;
            expect(bounds.width / bounds.height).toBeCloseTo(1280 / 768, 2);
            expect(bounds.x + bounds.width).toBeLessThanOrEqual(viewport.width + 1);
            expect(bounds.y + bounds.height).toBeLessThanOrEqual(viewport.height + 1);
          }
          expect(
            await original.evaluate(
              (element) => document.querySelector('.applicationCanvas') === element
            )
          ).toBe(true);
          await expect(canvas).toHaveAttribute('data-orientation-losses', '0');
        }
        await page.screenshot({ path: info.outputPath(`${screen}-portrait.png`) });
        if (!mobile) {
          await ui.getByRole('button', { name: 'Settings', exact: true }).click();
          await canvasExpect(
            ui.getByRole('dialog', { name: 'Game settings', exact: true })
          ).toBeVisible();
          await ui.getByRole('button', { name: 'Close settings', exact: true }).click();
          await canvasExpect(contents).toBeVisible();
        }
        await page.setViewportSize({ width: 1100, height: 700 });
        await canvasExpect(prompt).toHaveCount(0);
        await canvasExpect(contents).toBeVisible();
      }
    } finally {
      await context.close();
    }
  });
}

for (const [name, userAgent, platform, mobile] of deviceProfiles)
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

for (const [name, userAgent, platform, mobile] of deviceProfiles)
  test(`${name}: tile taps and returned or outgoing drags follow the device selection rules`, async ({
    browser,
  }) => {
    test.setTimeout(90_000);
    const context = await addonContext(browser, { ...options, userAgent, isMobile: mobile });
    await context.addInitScript((value) => {
      Object.defineProperty(navigator, 'platform', { value });
      Object.defineProperty(navigator, 'maxTouchPoints', { value: 5 });
    }, platform);
    try {
      const page = await context.newPage();
      await page.goto(new URL('/__scene-tests__', process.env.SKADI_URL).href);
      await page.waitForFunction(() => !!window.__skadiSceneTest);
      await page.evaluate(() => window.__skadiSceneTest.whenIdle());
      const inspect = () => page.evaluate(() => window.__skadiSceneTest.inspect());
      const point = (tileId: number) =>
        page.evaluate(
          (id) => window.__skadiSceneTest.pointForTile({ tileId: id, seat: 0, zone: 'hand' }),
          tileId
        );
      const selected = async () =>
        (await inspect()).tiles
          .filter(
            (tile) =>
              tile.visible && tile.seat === 0 && tile.zone === 'hand' && tile.hoverOffset !== 0
          )
          .map((tile) => tile.tileId);
      const tap = async (id: number) => {
        const target = await point(id);
        await page.touchscreen.tap(target.x, target.y);
        await page.evaluate(() => window.__skadiSceneTest.whenIdle());
      };
      const hand = (await inspect()).tiles.filter(
        (tile) => tile.visible && tile.seat === 0 && tile.zone === 'hand'
      );
      const first = hand[3].tileId;
      const second = hand[5].tileId;
      await tap(first);
      if (mobile) {
        expect((await inspect()).actions).toEqual([]);
        await expect.poll(selected).toEqual([first]);
        await tap(second);
        expect((await inspect()).actions).toEqual([]);
        await expect.poll(selected).toEqual([second]);
        await tap(second);
      }
      expect((await inspect()).actions).toEqual([
        { type: 'discard', tile: mobile ? second : first, riichi: false },
      ]);
      const session = await context.newCDPSession(page);
      try {
        for (const returned of [true, false]) {
          await page.evaluate(() => window.__skadiSceneTest.load('initial-deal'));
          if (mobile && returned) await tap(first);
          const target = await point(first);
          await session.send('Input.dispatchTouchEvent', {
            type: 'touchStart',
            touchPoints: [target],
          });
          await session.send('Input.dispatchTouchEvent', {
            type: 'touchMove',
            touchPoints: [{ x: target.x, y: target.y - 120 }],
          });
          if (returned)
            await session.send('Input.dispatchTouchEvent', {
              type: 'touchMove',
              touchPoints: [target],
            });
          await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
          await page.evaluate(() => window.__skadiSceneTest.whenIdle());
          if (mobile && returned) {
            expect((await inspect()).actions).toEqual([]);
            await expect.poll(selected).toEqual([first]);
            await tap(first);
          }
          expect((await inspect()).actions).toEqual([
            { type: 'discard', tile: first, riichi: false },
          ]);
        }
        if (mobile) {
          await page.evaluate(() => window.__skadiSceneTest.load('initial-deal'));
          const order = (await inspect()).tiles
            .filter((tile) => tile.visible && tile.seat === 0 && tile.zone === 'hand')
            .sort((a, b) => a.position[2] - b.position[2])
            .map((tile) => tile.tileId);
          const moved = order[13];
          const from = await point(moved);
          const to = await point(order[4]);
          await session.send('Input.dispatchTouchEvent', {
            type: 'touchStart',
            touchPoints: [from],
          });
          await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [to] });
          await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
          await page.evaluate(() => window.__skadiSceneTest.whenIdle());
          const expected = order.filter((id) => id !== moved);
          expected.splice(4, 0, moved);
          expect(
            (await inspect()).tiles
              .filter((tile) => tile.visible && tile.seat === 0 && tile.zone === 'hand')
              .sort((a, b) => a.position[2] - b.position[2])
              .map((tile) => tile.tileId)
          ).toEqual(expected);
          expect((await inspect()).actions).toEqual([]);
          await expect.poll(selected).toEqual([moved]);
          const target = await point(moved);
          await session.send('Input.dispatchTouchEvent', {
            type: 'touchStart',
            touchPoints: [target],
          });
          await session.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
          await page.evaluate(() => window.__skadiSceneTest.whenIdle());
          await expect.poll(selected).toEqual([]);
          await tap(moved);
          expect((await inspect()).actions).toEqual([]);
          await page.evaluate(() => window.__skadiSceneTest.load('round-reset'));
          await expect.poll(selected).toEqual([]);
        }
      } finally {
        await session.detach();
      }
    } finally {
      await context.close();
    }
  });

test('mobile mouse input selects tiles without invoking the desktop double-click shortcut', async ({
  browser,
}) => {
  const context = await addonContext(browser, { ...options, hasTouch: false });
  try {
    const page = await context.newPage();
    await page.goto(new URL('/__scene-tests__', process.env.SKADI_URL).href);
    await page.waitForFunction(() => !!window.__skadiSceneTest);
    await page.evaluate(() => window.__skadiSceneTest.whenIdle());
    expect(await page.evaluate(() => matchMedia('(pointer: fine)').matches)).toBe(true);
    const canvas = (await page.locator('.applicationCanvas').boundingBox())!;
    await page.mouse.dblclick(canvas.x + canvas.width / 2, canvas.y + canvas.height / 2);
    expect((await page.evaluate(() => window.__skadiSceneTest.inspect())).actions).toEqual([]);
    const tile = (await page.evaluate(() => window.__skadiSceneTest.inspect())).tiles.find(
      (candidate) => candidate.visible && candidate.seat === 0 && candidate.zone === 'hand'
    )!.tileId;
    for (const confirm of [false, true]) {
      const target = await page.evaluate(
        (id) => window.__skadiSceneTest.pointForTile({ tileId: id, seat: 0, zone: 'hand' }),
        tile
      );
      await page.mouse.click(target.x, target.y);
      await page.evaluate(() => window.__skadiSceneTest.whenIdle());
      expect((await page.evaluate(() => window.__skadiSceneTest.inspect())).actions).toEqual(
        confirm ? [{ type: 'discard', tile, riichi: false }] : []
      );
    }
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
