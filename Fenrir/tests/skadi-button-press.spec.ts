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
import { type Page } from '@playwright/test';
import { canvasUi, expect } from './utils/skadi-canvas';
import { interfaceScreen } from './utils/skadi-interface';
import { withScreenshotsOnTestFail } from './utils/screenshots';
import { PlayersGetMyEventsResponse } from '../../Common/tsclients/proto/mimir.pb';

withScreenshotsOnTestFail();
test.use({ deviceScaleFactor: 1 });
type Bounds = { x: number; y: number; width: number; height: number };

async function paintedPixels(page: Page, bounds: Bounds, name?: string, antialiasedText = false) {
  const screenshot = await page.screenshot({
    path: name ? test.info().outputPath(name) : undefined,
  });
  return page.evaluate(
    async ({ source, box, antialiasedText: includeAntialiasedText }) => {
      const image = new Image();
      image.src = 'data:image/png;base64,' + source;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.width;
      canvas.height = image.height;
      const context = canvas.getContext('2d')!;
      context.drawImage(image, 0, 0);
      const { data } = context.getImageData(0, 0, image.width, image.height);
      const ink: number[][] = [],
        border: number[][] = [];
      for (let y = Math.floor(box.y - 4); y < box.y + box.height + 5; y++) {
        for (let x = Math.floor(box.x - 4); x < box.x + box.width + 5; x++) {
          const offset = (y * image.width + x) * 4;
          const close = (rgb: number[]) =>
            rgb.every((value, channel) => Math.abs(data[offset + channel] - value) < 4);
          if (
            close([242, 237, 247]) ||
            (includeAntialiasedText &&
              data[offset] > 160 &&
              Math.abs(data[offset] - data[offset + 1]) < 12 &&
              Math.abs(data[offset + 1] - data[offset + 2]) < 20)
          )
            ink.push([x, y]);
          // A subpixel border blends with its fill at smaller canvas sizes.
          if (
            data[offset] > 150 &&
            data[offset + 1] > 120 &&
            data[offset] - data[offset + 1] > 15 &&
            data[offset + 1] - data[offset + 2] > 15
          )
            border.push([x, y]);
        }
      }
      return {
        inkCount: ink.length,
        inkTop: Math.min(...ink.map((point) => point[1])),
        inkBottom: Math.max(...ink.map((point) => point[1])),
        inkCenter: [0, 1].map(
          (axis) => ink.reduce((sum, point) => sum + point[axis], 0) / ink.length
        ),
        border: [0, 1].map((axis) => Math.min(...border.map((point) => point[axis]))),
        borderEnd: [0, 1].map((axis) => Math.max(...border.map((point) => point[axis]))),
      };
    },
    { source: screenshot.toString('base64'), box: bounds, antialiasedText }
  );
}

test('SKADI-109: buttons and contents move together while their shadows fade', async ({
  page,
  request,
}) => {
  test.setTimeout(60_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const [person] = await createTestAccounts(request, 1);
  await page.goto(process.env.SKADI_URL!);
  await chooseLogin(page);
  await authUi(page).getByLabel('Email', { exact: true }).fill(person.email);
  await authUi(page).getByLabel('Password', { exact: true }).fill(person.password);
  await authUi(page).getByRole('button', { name: 'Log in', exact: true }).click();
  await interfaceScreen(page, 'home');
  const button = canvasUi(page).getByRole('button', { name: 'Common lobby', exact: true });
  const frame = () => page.evaluate(() => window.__skadiUi.frame());
  for (const width of [1280, 960]) {
    await page.setViewportSize({ width, height: 768 });
    await frame();
    const bounds = await button.boundingBox();
    const hover = () => page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
    await hover();
    await frame();
    const normal = await paintedPixels(
      page,
      bounds,
      width === 1280 ? 'button-normal.png' : undefined
    );
    expect(normal.inkCount).toBeGreaterThan(30);
    expect(normal.border.every(Number.isFinite)).toBe(true);
    const checkPressed = async (name?: string) => {
      await frame();
      const pressed = await paintedPixels(page, bounds, name);
      expect(pressed.inkCount).toBeGreaterThan(30);
      for (let axis = 0; axis < 2; axis++) {
        expect(
          Math.abs(pressed.inkCenter[axis] - normal.inkCenter[axis] - (2 * width) / 1280)
        ).toBeLessThanOrEqual(1); // Larger home-button glyphs snap to device pixels at fractional canvas scales.
        expect(
          Math.abs(pressed.border[axis] - normal.border[axis] - (2 * width) / 1280)
        ).toBeLessThanOrEqual(1);
      }
      expect(await button.boundingBox()).toEqual(bounds);
    };
    await page.mouse.down();
    await checkPressed(width === 1280 ? 'button-pressed.png' : undefined);
    await page.mouse.move(8, 8);
    await page.mouse.up();
    await button.focus();
    await hover();
    await page.keyboard.down('Enter');
    await checkPressed();
    await page.keyboard.press('Tab'); // Blur cancels activation while the key is held.
    await page.keyboard.up('Enter');
  }
});

test('SKADI-110: home button borders stay visible while pressed inside the padded group', async ({
  page,
  request,
}) => {
  test.setTimeout(90_000);
  const [person] = await createTestAccounts(request, 1);
  await page.route('**/common.Mimir/GetMyEvents', (route) =>
    route.fulfill({
      contentType: 'application/protobuf',
      body: Buffer.from(
        PlayersGetMyEventsResponse.encode(
          PlayersGetMyEventsResponse.initialize({
            events: [
              {
                id: 1,
                title: 'Registered event',
                description: '',
                isOnline: true,
                platformId: 'PLATFORM_TYPE_PANTHEON',
              },
            ],
          })
        )
      ),
    })
  );
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(process.env.SKADI_URL!);
  await interfaceScreen(page, 'login');
  const ui = canvasUi(page);
  await chooseLogin(page);
  await authUi(page).getByLabel('Email', { exact: true }).fill(person.email);
  await authUi(page).getByLabel('Password', { exact: true }).fill(person.password);
  await authUi(page).getByRole('button', { name: 'Log in', exact: true }).click();
  await interfaceScreen(page, 'home');
  await expect(ui.getByRole('button', { name: 'My team', exact: true })).toBeEnabled();
  await expect(ui.getByRole('button', { name: 'Event lobbies', exact: true })).toBeEnabled();
  const frame = () => page.evaluate(() => window.__skadiUi.frame());
  for (const width of [1280, 960]) {
    await page.setViewportSize({ width, height: 768 });
    await frame();
    const controls = await ui.all();
    const group = controls.find((control) => control.name === 'home-choices')!.bounds;
    const scale = width / 1280;
    const common = controls.find((control) => control.name === 'common-lobby')!.bounds;
    const friendly = controls.find((control) => control.name === 'friendly')!.bounds;
    const events = controls.find((control) => control.name === 'event-lobbies')!.bounds;
    expect(common.width).toBeCloseTo(400 * scale, 0);
    expect(common.height).toBeCloseTo(72 * scale, 0);
    expect(friendly.y - common.y - common.height).toBeCloseTo(32 * scale, 0);
    expect(events.y - friendly.y - friendly.height).toBeCloseTo(32 * scale, 0);
    const canvas = (await page.locator('.applicationCanvas').boundingBox())!;
    expect(common.x + common.width / 2).toBeCloseTo(canvas.x + canvas.width / 4, 0);
    expect((common.y + events.y + events.height) / 2).toBeCloseTo(
      friendly.y + friendly.height / 2,
      0
    );
    for (const name of ['common-lobby', 'friendly', 'event-lobbies']) {
      const bounds = controls.find((control) => control.name === name)!.bounds;
      expect(bounds.x - group.x).toBeCloseTo(8 * scale, 0);
      expect(group.x + group.width - bounds.x - bounds.width).toBeCloseTo(8 * scale, 0);
      expect(bounds.y + bounds.height + 2 * scale).toBeLessThan(group.y + group.height);
      await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
      await frame();
      const normal = await paintedPixels(page, bounds);
      await page.mouse.down();
      await frame();
      const pressed = await paintedPixels(
        page,
        bounds,
        width === 1280 ? `home-${name}-pressed.png` : undefined
      );
      for (let axis = 0; axis < 2; axis++) {
        expect(normal.borderEnd[axis]).toBeGreaterThan(0);
        expect(
          Math.abs(pressed.borderEnd[axis] - normal.borderEnd[axis] - 2 * scale)
        ).toBeLessThanOrEqual(1);
      }
      await page.mouse.move(8, 8);
      await page.mouse.up();
      await interfaceScreen(page, 'home');
    }
    for (const [name, title] of [
      ['characters-open', 'My team'],
      ['game-settings', 'Settings'],
    ]) {
      const target = ui.getByRole('button', { name: title, exact: true });
      await target.focus();
      const bounds = await target.boundingBox();
      await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
      await frame();
      const normal = await paintedPixels(page, bounds);
      await page.mouse.down();
      await frame();
      const pressed = await paintedPixels(
        page,
        bounds,
        width === 1280 ? `${name}-pressed.png` : undefined
      );
      expect(normal.borderEnd[1]).toBeGreaterThan(0);
      expect(Math.abs(pressed.borderEnd[1] - normal.borderEnd[1] - 2 * scale)).toBeLessThanOrEqual(
        1
      );
      await page.mouse.move(8, 8);
      await page.mouse.up();
      await interfaceScreen(page, 'home');
    }
  }
});

test('event lobby buttons keep their right borders while pressed', async ({ page }) => {
  test.setTimeout(90000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(new URL('/screen-preview?embedded=1&screen=events', process.env.SKADI_URL).href);
  await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true', {
    timeout: 60000,
  });
  const ui = canvasUi(page);
  const frame = () =>
    page.evaluate(
      () =>
        new Promise<void>((resolve) => {
          requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
        })
    );
  for (const width of [1280, 640]) {
    await page.setViewportSize({ width, height: width === 1280 ? 800 : 420 });
    await frame();
    for (const title of ['Evening mahjong', 'Winter tournament']) {
      const target = ui.getByRole('button', { name: title, exact: true });
      await target.focus();
      const bounds = await target.boundingBox();
      await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
      await frame();
      await page.mouse.down();
      await frame();
      const pressed = await paintedPixels(page, bounds, `event-${title}-${width}-pressed.png`);
      expect(pressed.borderEnd[0]).toBeGreaterThan(0);
      expect(
        Math.abs(pressed.borderEnd[0] - bounds.x - bounds.width - (2 * width) / 1280)
      ).toBeLessThanOrEqual(1.5); // Outer strokes blend with the fill at fractional canvas scales.
      await page.mouse.move(8, 8);
      await page.mouse.up();
    }
  }
});

test('outfit action borders stay visible while pressed for locked and unlocked outfits', async ({
  page,
}) => {
  test.setTimeout(90000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const frame = () =>
    page.evaluate(
      () =>
        new Promise<void>((resolve) => {
          requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
        })
    );
  for (const [portrait, title] of [
    ['female1', 'Offer a present'],
    ['female1_bond', 'Change outfit'],
  ]) {
    const url = new URL('/screen-preview?embedded=1&screen=characters', process.env.SKADI_URL);
    url.searchParams.set('portrait', portrait);
    await page.goto(url.href);
    await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true', {
      timeout: 60000,
    });
    const target = canvasUi(page).getByRole('button', { name: title, exact: true });
    await expect(target).toBeEnabled();
    for (const width of [1280, 640]) {
      await page.setViewportSize({ width, height: width === 1280 ? 800 : 420 });
      await frame();
      const canvas = (await page.locator('.applicationCanvas').boundingBox())!;
      const list = (await canvasUi(page).all()).find(
        (control) => control.name === 'character-list'
      )!.bounds;
      expect(list.x - canvas.x).toBeCloseTo((16 * canvas.width) / 1280, 0);
      const bounds = await target.boundingBox();
      await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
      await frame();
      await page.mouse.down();
      await frame();
      const pressed = await paintedPixels(page, bounds, `outfit-${portrait}-${width}-pressed.png`);
      for (let axis = 0; axis < 2; axis++) {
        const edge = axis === 0 ? bounds.x + bounds.width : bounds.y + bounds.height;
        expect(pressed.borderEnd[axis]).toBeGreaterThan(0);
        expect(Math.abs(pressed.borderEnd[axis] - edge - (2 * width) / 1280)).toBeLessThanOrEqual(
          1.5
        );
      }
      expect(await target.boundingBox()).toEqual(bounds);
      await page.mouse.move(8, 8);
      await page.mouse.up();
    }
  }
});

test('single-line and multiline event buttons have consistent vertical text padding', async ({
  page,
}) => {
  test.setTimeout(90000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(new URL('/screen-preview?embedded=1&screen=events', process.env.SKADI_URL).href);
  await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true', {
    timeout: 60000,
  });
  const ui = canvasUi(page);
  for (const width of [1280, 640]) {
    await page.setViewportSize({ width, height: width === 1280 ? 800 : 420 });
    const padding: { top: number; bottom: number }[] = [];
    for (const id of [21, 28, 32]) {
      const control = (await ui.all()).find((entry) => entry.name === 'event-' + id)!;
      const target = ui.getByRole('button', { name: control.label, exact: true });
      await target.focus();
      await page.mouse.move(8, 8);
      await page.evaluate(
        () =>
          new Promise<void>((resolve) => {
            requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
          })
      );
      const bounds = await target.boundingBox();
      const pixels = await paintedPixels(page, bounds, `event-padding-${id}-${width}.png`, true);
      expect(pixels.inkCount).toBeGreaterThan(0);
      padding.push({
        top: pixels.inkTop - bounds.y,
        bottom: bounds.y + bounds.height - 1 - pixels.inkBottom,
      });
    }
    for (const current of padding.slice(1)) {
      expect(Math.abs(current.top - padding[0].top)).toBeLessThanOrEqual(2);
      expect(Math.abs(current.bottom - padding[0].bottom)).toBeLessThanOrEqual(2);
    }
  }
});
