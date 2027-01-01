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
import {
  OnlineCharacterCollection,
  OnlineShopCollection,
} from '../../Common/tsclients/proto/frey.pb';
import { canvasUi, expect } from './utils/skadi-canvas';
import { clickInterface, interfaceControls, interfaceScreen } from './utils/skadi-interface';

test.use({ hasTouch: true });

for (const reduced of [false, true]) {
  test(`portrait zoom-out ${reduced ? 'respects reduced motion' : 'eases into the fitted view and can be interrupted'}`, async ({
    page,
  }, info) => {
    await page.setViewportSize({ width: 1280, height: 768 });
    await page.emulateMedia({ reducedMotion: reduced ? 'reduce' : 'no-preference' });
    await page.goto(
      new URL(
        '/screen-preview?embedded=1&screen=characters&portrait=female1',
        process.env.SKADI_URL
      ).href
    );
    await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
    await clickInterface(page, 'character-portrait-open');
    const art = async () =>
      (await interfaceControls(page)).find((control) => control.name === 'portrait-viewer-art')!;
    await expect.poll(async () => (await art())?.naturalHeight ?? 0).toBeGreaterThan(0);
    await page.clock.install();
    await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 1000));
    const frame = () => page.evaluate(() => window.__skadiUi.frame());
    await page.mouse.move(640, 384);
    await page.mouse.down();
    await page.mouse.move(740, 484);
    await page.mouse.up();
    await frame();
    const start = (await art()).bounds;
    const fit = async () => {
      await page.mouse.move(640, 384);
      await page.mouse.wheel(0, 100000);
      await expect
        .poll(async () => {
          await frame();
          return (await interfaceControls(page)).find(
            (control) => control.name === 'portrait-viewer-zoom-slider'
          )?.metadata?.value;
        })
        .toBeCloseTo(768 / (await art()).naturalHeight!, 5);
    };
    await fit();
    if (!reduced) {
      await page.clock.runFor(32);
      await frame();
      const first = (await art()).bounds;
      expect(first.height).toBeGreaterThan(768);
      expect(first.height).toBeLessThan(start.height);
      expect(first.y).toBeGreaterThan(0);
      expect(first.y).toBeLessThan(start.y);
      await page.clock.runFor(68);
      await frame();
      const middle = (await art()).bounds;
      expect(middle.height).toBeGreaterThan(768);
      expect(middle.height).toBeLessThan(first.height);
      expect(middle.y).toBeGreaterThan(0);
      expect(middle.y).toBeLessThan(first.y);
      await page.screenshot({ path: info.outputPath('portrait-fit-middle.png') });
      await fit();
      await page.clock.runFor(50);
      await frame();
      expect((await art()).bounds.height).toBeLessThan(middle.height);
      expect((await art()).bounds.height).toBeGreaterThan(768);
      await page.clock.runFor(100);
      await frame();
    }
    const settled = (await art()).bounds;
    expect(settled.height).toBeCloseTo(768, 0);
    expect(settled.y).toBeCloseTo(0, 0);
    expect(Math.abs(settled.x - (1280 - settled.width) / 2)).toBeLessThanOrEqual(1);
    if (!reduced) {
      await page.mouse.wheel(0, -500);
      await frame();
      await fit();
      await page.clock.runFor(64);
      await frame();
      await page.mouse.down();
      await page.mouse.move(680, 404);
      await page.mouse.up();
      await frame();
      const dragged = (await art()).bounds;
      await page.clock.runFor(300);
      await frame();
      expect((await art()).bounds).toEqual(dragged);
    }
  });
}

for (const bond of [false, true]) {
  test(`character portrait inspection supports ${bond ? 'unlocked' : 'regular'} outfits, dragging and zoom`, async ({
    page,
    request,
    context,
  }, info) => {
    test.setTimeout(120_000);
    const app = await request.get(process.env.SKADI_URL!);
    await expect(app).toBeOK();
    test.skip(!(await app.text()).includes('/@vite/client'), 'Requires development GUI inspection');
    const [person] = await createTestAccounts(request, 1);
    const collection = OnlineCharacterCollection.initialize({
      characters: [{ id: 'female1' }],
      ownedCharacterIds: ['female1'],
      selectedCharacterId: 'female1',
      gems: 40,
      outfitPrice: 20,
      unlockedBondCharacterIds: bond ? ['female1'] : [],
      activeBondCharacterIds: bond ? ['female1'] : [],
    });
    await page.route('**/common.Frey/GetOnlineShop', (route) =>
      route.fulfill({
        contentType: 'application/protobuf',
        body: Buffer.from(
          OnlineShopCollection.encode(
            OnlineShopCollection.initialize({
              gems: 40,
              items: [],
              ownedItemIds: ['stick:classic', 'surface:1', 'back:cedar'],
              selectedItemIds: ['stick:classic', 'surface:1', 'back:cedar'],
            })
          )
        ),
      })
    );
    await page.route('**/common.Frey/GetOnlineCharacters', (route) =>
      route.fulfill({
        contentType: 'application/protobuf',
        body: Buffer.from(OnlineCharacterCollection.encode(collection)),
      })
    );
    await page.route('**/common.Frey/*OnlineOutfit', (route) =>
      route.fulfill({
        contentType: 'application/protobuf',
        body: Buffer.from(OnlineCharacterCollection.encode(collection)),
      })
    );
    await page.setViewportSize({ width: 1280, height: 768 });
    await page.goto(process.env.SKADI_URL!);
    await expect
      .poll(() => page.evaluate(() => window.__skadiUi?.state().screen), { timeout: 30_000 })
      .toBe('login');
    await interfaceScreen(page, 'login');
    await chooseLogin(page);
    await authUi(page).getByLabel('Email', { exact: true }).fill(person.email);
    await authUi(page).getByLabel('Password', { exact: true }).fill(person.password);
    await clickInterface(page, 'login-submit');
    await interfaceScreen(page, 'home');
    await clickInterface(page, 'characters-open');
    await interfaceScreen(page, 'characters');
    const control = async (name: string) =>
      (await interfaceControls(page)).find((entry) => entry.name === name)!;
    const artwork = async () => (await control('portrait-viewer-art')).bounds;
    const expectVisible = async () => {
      const bounds = await artwork();
      const viewport = (await page.locator('.applicationCanvas').boundingBox())!;
      const overlap = (start: number, size: number, edge: number, length: number) =>
        Math.max(0, Math.min(edge + length, start + size) - Math.max(edge, start));
      const area =
        overlap(bounds.x, bounds.width, viewport.x, viewport.width) *
        overlap(bounds.y, bounds.height, viewport.y, viewport.height);
      const required = Math.min(
        bounds.width * bounds.height * 0.25,
        Math.min(viewport.width, bounds.width) * Math.min(viewport.height, bounds.height)
      );
      // GUI layout rounds to canvas pixels, so allow a small rasterization tolerance.
      expect(area / required).toBeGreaterThanOrEqual(0.99);
    };
    await expect.poll(async () => (await control('menu-portrait')).alpha).toBe(1);
    const state = await page.evaluate(() => window.__skadiUi.state());
    const ui = canvasUi(page);
    const settings = ui.getByRole('button', { name: 'Settings', exact: true });
    await expect(settings).toBeHidden();
    await expect.poll(async () => (await control('portrait-viewer')).visible).toBe(false);
    await clickInterface(page, 'character-history');
    await expect.poll(async () => (await control('portrait-viewer')).visible).toBe(false);
    const biography = (await control('character-story-shade')).bounds;
    await page.mouse.click(biography.x + biography.width / 2, biography.y + 16);
    await expect.poll(async () => (await control('portrait-viewer')).visible).toBe(false);
    if (bond) {
      const outfitResponse = page.waitForResponse((response) =>
        response.url().endsWith('/SelectOnlineOutfit')
      );
      await clickInterface(page, 'character-outfit');
      await outfitResponse;
    } else {
      await clickInterface(page, 'character-outfit');
      await expect.poll(async () => (await control('portrait-viewer')).visible).toBe(false);
    }
    await expect.poll(() => page.evaluate(() => window.__skadiUi.state().pending)).toBe(false);
    await expect.poll(async () => (await control('portrait-viewer')).visible).toBe(false);
    const open = async () => {
      await expect.poll(async () => (await control('menu-portrait')).alpha).toBe(1);
      await page.evaluate(() => window.__skadiUi.frame());
      const bounds = (await control('character-portrait-open')).bounds;
      await page.mouse.click(bounds.x + bounds.width * 0.65, bounds.y + bounds.height * 0.25);
      await expect.poll(async () => (await control('portrait-viewer')).visible).toBe(true);
      await page.evaluate(() => window.__skadiUi.frame());
      await expect(settings).toBeHidden();
      const close = (await control('portrait-viewer-close')).bounds;
      const canvas = (await page.locator('.applicationCanvas').boundingBox())!;
      const margin = (24 * canvas.width) / 1280;
      expect(close.x + close.width).toBeCloseTo(canvas.x + canvas.width - margin, 0);
      expect(close.y).toBeCloseTo(canvas.y + margin, 0);
    };
    await open();
    const art = await control('portrait-viewer-art');
    expect(art.metadata?.characterId).toBe(bond ? 'female1_bond' : 'female1');
    expect(art.source).toBe((await control('menu-portrait')).source);
    expect(art.bounds.width).toBeCloseTo(art.naturalWidth!, 0);
    expect(art.bounds.height).toBeCloseTo(art.naturalHeight!, 0);
    await page.mouse.move(500, 300);
    await page.mouse.down();
    await page.mouse.move(600, 100, { steps: 6 });
    await page.mouse.up();
    await expect
      .poll(async () => (await control('portrait-viewer-art')).bounds.y)
      .toBeCloseTo(art.bounds.y - 200, 0);
    expect((await control('portrait-viewer-art')).bounds.x).toBeCloseTo(art.bounds.x + 100, 0);
    await page.mouse.move(640, 320);
    await page.mouse.wheel(0, -100000);
    await expect
      .poll(async () => Math.abs((await artwork()).height - art.naturalHeight! * 1.5))
      .toBeLessThanOrEqual(1);
    expect(Math.abs((await artwork()).width - art.naturalWidth! * 1.5)).toBeLessThanOrEqual(1);
    await expectVisible();
    for (const [x, y] of [
      [-5000, -5000],
      [5000, 5000],
    ]) {
      await page.mouse.move(640, 320);
      await page.mouse.down();
      await page.mouse.move(x, y);
      await page.mouse.up();
      await page.evaluate(() => window.__skadiUi.frame());
      await expectVisible();
    }
    await page.mouse.move(640, 320);
    await page.mouse.wheel(0, 100000);
    await expect.poll(async () => (await artwork()).height).toBeCloseTo(768, 0);
    expect((await artwork()).y).toBeCloseTo(0, 0);
    expect(
      Math.abs((await artwork()).x - (1280 - (await artwork()).width) / 2)
    ).toBeLessThanOrEqual(1);
    await page.mouse.down();
    await page.mouse.move(-5000, -5000);
    await page.mouse.up();
    await page.evaluate(() => window.__skadiUi.frame());
    await expectVisible();
    await page.screenshot({ path: info.outputPath('portrait-inspection.png') });
    // Clicking through the overlay must not return to the home screen.
    await page.mouse.click(48, 48);
    expect(await page.evaluate(() => window.__skadiUi.state())).toEqual(state);
    await page.keyboard.press('Tab');
    await page.keyboard.press('Escape');
    await expect.poll(async () => (await control('portrait-viewer')).visible).toBe(false);
    await expect(settings).toBeHidden();
    await interfaceScreen(page, 'characters');
    await page.setViewportSize({ width: 800, height: 480 });
    await page.evaluate(() => window.__skadiUi.frame());
    await open();
    const before = (await control('portrait-viewer-art')).bounds;
    const touch = await context.newCDPSession(page);
    await touch.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x: 350, y: 250 }],
    });
    await touch.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: 400, y: 150 }],
    });
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect
      .poll(async () => Math.abs((await control('portrait-viewer-art')).bounds.y - before.y + 100))
      .toBeLessThanOrEqual(1);
    expect(
      Math.abs((await control('portrait-viewer-art')).bounds.x - before.x - 50)
    ).toBeLessThanOrEqual(1);
    const zoom = (await control('portrait-viewer-zoom-slider')).bounds;
    expect(zoom.x).toBeLessThan(40);
    expect(zoom.height).toBeGreaterThan(zoom.width);
    const sliderX = zoom.x + zoom.width / 2;
    await touch.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x: sliderX, y: zoom.y + zoom.height / 2 }],
    });
    await touch.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: sliderX, y: zoom.y - 20 }],
    });
    await expect
      .poll(async () => Math.abs((await artwork()).height - before.height * 1.5))
      .toBeLessThanOrEqual(1);
    await expectVisible();
    await touch.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: sliderX, y: zoom.y + zoom.height + 20 }],
    });
    await expect.poll(async () => (await artwork()).height).toBeCloseTo(480, 0);
    expect((await artwork()).y).toBeCloseTo(0, 0);
    await expectVisible();
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    const fitted = await artwork();
    await touch.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x: 400, y: 220 }],
    });
    await touch.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: 440, y: 190 }],
    });
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect
      .poll(async () => Math.abs((await artwork()).x - fitted.x - 40))
      .toBeLessThanOrEqual(1);
    expect(Math.abs((await artwork()).y - fitted.y + 30)).toBeLessThanOrEqual(1);
    await expectVisible();
    const moving = await artwork();
    await touch.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x: 400, y: 220 }],
    });
    await touch.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
    await page.mouse.move(500, 300);
    await page.evaluate(() => window.__skadiUi.frame());
    expect(await artwork()).toEqual(moving);
    await clickInterface(page, 'portrait-viewer-close');
    await expect.poll(async () => (await control('portrait-viewer')).visible).toBe(false);
    await expect(settings).toBeHidden();
    expect(await page.evaluate(() => window.__skadiUi.state())).toEqual(state);
    await clickInterface(page, 'menu-back');
    await interfaceScreen(page, 'home');
    await expect(settings).toBeVisible();
  });
}
