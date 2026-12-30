/* This file is part of Pantheon. SPDX-License-Identifier: GPL-3.0-or-later */

import { type Page } from '@playwright/test';
import { test } from './utils/addon-test';
import { canvasUi, expect, type CanvasLocator } from './utils/skadi-canvas';
import { advanceSkadiTime, pauseSkadiTime } from './utils/skadi-clock';
import { withScreenshotsOnTestFail } from './utils/screenshots';

withScreenshotsOnTestFail();
test.use({ viewport: { width: 1280, height: 768 }, timezoneId: 'UTC' });

async function open(page: Page, screen = 'home') {
  await page.goto(
    new URL(`/screen-preview?embedded=1&screen=${screen}`, process.env.SKADI_URL).href
  );
  await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
}
const center = async (control: CanvasLocator) => {
  const bounds = await control.boundingBox();
  return { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 };
};
const data = (page: Page) =>
  page
    .locator('.applicationCanvas')
    .evaluate((element) => (element as HTMLCanvasElement & { skadiScene(): any }).skadiScene());

test('help defaults on, persists an opt-out and can be re-enabled with the keyboard', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.install();
  await open(page);
  const ui = canvasUi(page);
  const settings = ui.getByRole('button', { name: 'Settings', exact: true });
  const help = ui.getByRole('checkbox', { name: 'Help popups', exact: true });
  await settings.click();
  await expect(help).toHaveAttribute('aria-checked', 'true');
  await help.focus();
  const close = ui.getByRole('button', { name: 'Close settings', exact: true });
  const point = await center(close);
  await page.mouse.move(point.x, point.y);
  await expect(ui.getByRole('tooltip', { name: 'Close settings', exact: true })).toBeVisible();
  await page.keyboard.press('Space');
  await expect(help).toHaveAttribute('aria-checked', 'false');
  await expect(ui.getByRole('tooltip')).toHaveCount(0);
  expect((await data(page)).helpPopups.visible).toBe(false);
  expect(await page.evaluate(() => localStorage.getItem('skadi.helpPopups'))).toBe('false');
  await close.click();
  await expect(ui.getByRole('dialog', { name: 'Game settings', exact: true })).toBeHidden();
  await pauseSkadiTime(page);
  const team = await center(ui.getByRole('button', { name: 'My team', exact: true }));
  await page.mouse.move(team.x, team.y);
  await advanceSkadiTime(page, 800);
  await expect(ui.getByRole('tooltip')).toHaveCount(0);
  await page.clock.resume();
  await page.reload();
  await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
  await settings.click();
  await expect(help).toHaveAttribute('aria-checked', 'false');
  await help.press('Space');
  await expect(help).toHaveAttribute('aria-checked', 'true');
  await close.click();
  await expect(ui.getByRole('dialog', { name: 'Game settings', exact: true })).toBeHidden();
  const restoredTeam = await center(ui.getByRole('button', { name: 'My team', exact: true }));
  await page.mouse.move(restoredTeam.x, restoredTeam.y);
  await expect(ui.getByRole('tooltip', { name: 'My team', exact: true })).toBeVisible();
  await settings.click();
  await ui.getByRole('radio', { name: 'Русский', exact: true }).click();
  await expect(ui.getByRole('checkbox', { name: 'Подсказки', exact: true })).toHaveAttribute(
    'aria-checked',
    'true'
  );
});

test('blocked storage keeps default help and allows a runtime opt-out', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => {
    const get = Storage.prototype.getItem;
    const set = Storage.prototype.setItem;
    Storage.prototype.getItem = function (key) {
      if (key === 'skadi.helpPopups') throw new Error('Storage unavailable');
      return get.call(this, key);
    };
    Storage.prototype.setItem = function (key, value) {
      if (key === 'skadi.helpPopups') throw new Error('Storage unavailable');
      set.call(this, key, value);
    };
  });
  await open(page, 'replay-table');
  const ui = canvasUi(page);
  await ui.getByRole('button', { name: 'Settings', exact: true }).click();
  const help = ui.getByRole('checkbox', { name: 'Help popups', exact: true });
  await expect(help).toHaveAttribute('aria-checked', 'true');
  await help.click();
  await expect(help).toHaveAttribute('aria-checked', 'false');
  expect((await data(page)).helpPopups.enabled).toBe(false);
});

test.describe('disabled touch help', () => {
  test.use({ hasTouch: true });
  test('holds and short taps activate once without opening a popup', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.addInitScript(() => localStorage.setItem('skadi.helpPopups', 'false'));
    await open(page, 'game-actions');
    await page.clock.install();
    await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 1000));
    const ui = canvasUi(page);
    const control = ui.getByRole('button', { name: 'Automatic winning', exact: true });
    const pressed = await control.getAttribute('aria-pressed');
    const point = await center(control);
    const touch = await page.context().newCDPSession(page);
    await touch.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ ...point, id: 1 }],
    });
    await page.clock.runFor(750);
    await expect(ui.getByRole('tooltip')).toHaveCount(0);
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await page.clock.runFor(32);
    await expect(control).toHaveAttribute('aria-pressed', pressed === 'true' ? 'false' : 'true');
    await page.touchscreen.tap(point.x, point.y);
    await page.clock.runFor(32);
    await expect(control).toHaveAttribute('aria-pressed', pressed!);
    await touch.detach();
  });
});

for (const [kind, date, compact] of [
  ['snow', '2026-12-25T12:00:00Z', false],
  ['sakura', '2027-04-01T12:00:00Z', true],
] as const) {
  test.describe(`${kind} beneath help`, () => {
    test.use({
      viewport: compact ? { width: 640, height: 384 } : { width: 1280, height: 768 },
      deviceScaleFactor: compact ? 2 : 1,
    });
    test('particles cross behind the popup without changing its pixels or cached texture', async ({
      page,
    }) => {
      test.setTimeout(90_000);
      const modules: string[] = [];
      page.on('request', (request) => {
        if (new URL(request.url()).pathname === '/app/testing/sceneInspection.ts')
          modules.push(request.url());
      });
      await page.clock.install({ time: new Date(date) });
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await open(page);
      await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 1000));
      const before = await data(page);
      const ui = canvasUi(page);
      const point = await center(ui.getByRole('button', { name: 'Settings', exact: true }));
      await page.mouse.move(point.x, point.y);
      await page.clock.runFor(650);
      const hint = ui.getByRole('tooltip', { name: 'Settings', exact: true });
      await expect(hint).toBeVisible();
      const start = await data(page);
      expect(start.helpPopups.visible).toBe(true);
      expect(start.seasonalParticles.kind).toBe(kind);
      expect(start.seasonalParticles.surfaces.map((s: any) => s.key).sort()).toEqual(
        before.seasonalParticles.surfaces.map((s: any) => s.key).sort()
      );
      const [x, y, width, height] = start.helpPopups.rect;
      let crossing = false;
      let current = start;
      for (let attempt = 0; attempt < 60 && !crossing; attempt++) {
        await page.clock.runFor(500);
        current = await data(page);
        crossing = current.seasonalParticles.particles.some((particle: any) => {
          const [px, py] = particle.position;
          return px > x + 8 && px < x + width - 8 && py > y + 8 && py < y + height - 8;
        });
      }
      expect(crossing).toBe(true);
      expect(current.helpPopups.uploads).toBe(start.helpPopups.uploads);
      expect(current.paintCounts.skadi_hud).toBe(start.paintCounts.skadi_hud);
      expect(current.helpPopups.size[1]).toBeLessThanOrEqual(145);
      const pixels = () =>
        page.locator('.applicationCanvas').evaluate(
          async (element, { rect, paths }) => {
            const canvas = element as HTMLCanvasElement;
            let scene;
            for (const path of paths) {
              const candidate = (await import(path)).currentScene();
              if (candidate?.canvas === canvas) {
                scene = candidate;
                break;
              }
            }
            if (!scene) throw new Error('Active native scene is unavailable');
            // Ordinary inspection resets probing each rAF. Force and read one
            // native frame in this same task, including while weather is stopped.
            scene.client.probe_frames(true);
            void (window as any).__skadiUi.frame();
            const gl = canvas.getContext('webgl2')!;
            const scale = canvas.width / 1280;
            const [left, top, boxWidth, boxHeight] = rect;
            const w = Math.floor((boxWidth - 16) * scale),
              h = Math.floor((boxHeight - 16) * scale);
            const bytes = new Uint8Array(w * h * 4);
            gl.readPixels(
              Math.round((left + 8) * scale),
              canvas.height - Math.round((top + boxHeight - 8) * scale),
              w,
              h,
              gl.RGBA,
              gl.UNSIGNED_BYTE,
              bytes
            );
            scene.client.probe_frames(false);
            return [...bytes];
          },
          { rect: current.helpPopups.rect, paths: modules }
        );
      const withEffect = await pixels();
      expect(withEffect.some((value) => value !== 0)).toBe(true);
      await page.screenshot({ path: test.info().outputPath(`${kind}-below-help.png`) });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await expect
        .poll(async () => {
          await page.clock.runFor(32);
          await page.evaluate(() => {
            void (window as any).__skadiUi.frame();
          });
          return (await data(page)).seasonalParticles.enabled;
        })
        .toBe(false);
      await expect(hint).toBeVisible();
      const withoutEffect = await pixels();
      expect(withoutEffect.length).toBe(withEffect.length);
      const changed = withEffect.reduce(
        (count, value, index) => count + Number(value !== withoutEffect[index]),
        0
      );
      expect(changed).toBe(0);
      expect((await data(page)).helpPopups.uploads).toBe(start.helpPopups.uploads);
    });
  });
}
