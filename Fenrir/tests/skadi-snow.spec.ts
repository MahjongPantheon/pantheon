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
import type { Page } from '@playwright/test';

type Particle = {
  id: number;
  position: [number, number];
  velocity: [number, number];
  radius: number;
  surface: string | null;
};
type Snow = {
  enabled: boolean;
  capacity: number;
  count: number;
  falling: number;
  settled: number;
  blown: number;
  draws: number;
  points: number;
  steps: number;
  settlingChance: number;
  contacts: number;
  catches: number;
  particles: Particle[];
  surfaces: { key: string; left: number; right: number; top: number }[];
};
const hasPile = (snow: Snow) =>
  snow.particles.some((particle) => {
    const surface = snow.surfaces.find((item) => item.key === particle.surface);
    return surface && surface.top - particle.position[1] > 3;
  });
async function state(page: Page): Promise<{ snow: Snow; paints: number }> {
  return page.evaluate(async () => {
    const path = '/app/testing/sceneInspection.ts';
    const scene = (await import(path)).currentScene();
    const inspection = JSON.parse(scene.client.scene_inspect());
    return { snow: inspection.seasonalParticles, paints: inspection.paintCounts.skadi_hud };
  });
}
async function open(page: Page, screen = 'home', date = '2026-12-25T12:00:00Z') {
  await page.clock.install({ time: new Date(date) });
  await page.goto(
    new URL(`/screen-preview?embedded=1&screen=${screen}`, process.env.SKADI_URL).href
  );
  await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
  await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 1000));
}

for (const deviceScaleFactor of [1, 2]) {
  test.describe(`Christmas snow at density ${deviceScaleFactor}`, () => {
    test.use({
      viewport:
        deviceScaleFactor === 1 ? { width: 1280, height: 800 } : { width: 640, height: 420 },
      deviceScaleFactor,
    });
    test('snow piles, scatters on clicks and falls from disappearing buttons without repainting the UI', async ({
      page,
      context: browserContext,
    }, info) => {
      test.setTimeout(90_000);
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));
      await browserContext.addCookies([
        { name: 'lng', value: 'en', domain: process.env.COOKIE_DOMAIN!, path: '/' },
      ]);
      await open(page);
      await page.clock.runFor(12_000);
      let before = await state(page);
      // Stacking depends on arrivals and individual falling speeds. Wait for
      // an actual second layer, bounded to 28 seconds of simulated weather.
      for (let attempt = 0; attempt < 4 && !hasPile(before.snow); attempt++) {
        await page.clock.runFor(4000);
        before = await state(page);
      }
      expect(before.snow.enabled).toBe(true);
      expect(before.snow.settlingChance).toBeCloseTo(0.4);
      expect(before.snow.catches).toBeLessThan(before.snow.contacts);
      expect(before.snow.settled).toBeGreaterThan(30);
      expect(before.snow.falling).toBeGreaterThan(0);
      expect(before.snow.points).toBe(before.snow.count);
      expect(before.snow.count).toBeLessThanOrEqual(before.snow.capacity);
      expect(hasPile(before.snow)).toBe(true);
      await page.screenshot({ path: info.outputPath('snow-piles.png'), scale: 'css' });
      await page.clock.runFor(1000);
      const steady = await state(page);
      expect(steady.snow.draws).toBeGreaterThan(before.snow.draws);
      expect(steady.paints).toBe(before.paints);

      const canvas = (await page.locator('.applicationCanvas').boundingBox())!;
      const shop = await canvasUi(page)
        .getByRole('button', { name: /^Wishing crystals:/ })
        .boundingBox();
      const scale = canvas.width / 1280;
      const point = [
        (shop.x + shop.width / 2 - canvas.x) / scale,
        (shop.y + shop.height / 2 - canvas.y) / scale,
      ];
      await canvasUi(page)
        .getByRole('button', { name: /^Wishing crystals:/ })
        .click();
      await page.clock.runFor(500);
      await expect(
        canvasUi(page).getByRole('tab', { name: 'Riichi sticks', exact: true })
      ).toBeVisible();
      const after = await state(page);
      expect(after.snow.blown).toBeGreaterThan(steady.snow.blown);
      const live = new Set(after.snow.surfaces.map((surface) => surface.key));
      const released = steady.snow.particles.filter(
        (particle) =>
          particle.surface &&
          !live.has(particle.surface) &&
          Math.hypot(particle.position[0] - point[0], particle.position[1] - point[1]) > 110
      );
      expect(released.length).toBeGreaterThan(0);
      const falling = after.snow.particles.filter(
        (particle) => released.some((old) => old.id === particle.id) && particle.surface === null
      );
      expect(falling.length).toBeGreaterThan(0);
      await page.clock.runFor(250);
      const later = await state(page);
      expect(
        later.snow.particles.some((particle) => {
          const old = falling.find((item) => item.id === particle.id);
          return old && particle.position[1] > old.position[1] + 1;
        })
      ).toBe(true);

      // Check real GPU pixels against the same settled scene with snow disabled.
      const snow = await state(page);
      const withSnow = await page.screenshot({ scale: 'css' });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await expect
        .poll(async () => {
          await page.clock.runFor(32);
          return (await state(page)).snow.enabled;
        })
        .toBe(false);
      expect((await state(page)).snow.count).toBe(0);
      const withoutSnow = await page.screenshot({ scale: 'css' });
      const whitened = await page.evaluate(
        async ({ snowPixels, plainPixels, particles, box }) => {
          const decode = async (source: string) => {
            const image = new Image();
            image.src = 'data:image/png;base64,' + source;
            await image.decode();
            const sample = document.createElement('canvas');
            sample.width = image.width;
            sample.height = image.height;
            const context = sample.getContext('2d')!;
            context.drawImage(image, 0, 0);
            return {
              width: image.width,
              data: context.getImageData(0, 0, image.width, image.height).data,
            };
          };
          const [a, b] = await Promise.all([decode(snowPixels), decode(plainPixels)]);
          let changed = 0;
          for (const particle of particles) {
            const x = Math.round(box.x + (particle.position[0] * box.width) / 1280);
            const y = Math.round(box.y + (particle.position[1] * box.height) / 768);
            if (x < 2 || x >= a.width - 2 || y < 2 || y >= box.y + box.height - 2) continue;
            const at = (y * a.width + x) * 4;
            if (a.data[at + 1] + a.data[at + 2] > b.data[at + 1] + b.data[at + 2] + 20) changed++;
          }
          return changed;
        },
        {
          snowPixels: withSnow.toString('base64'),
          plainPixels: withoutSnow.toString('base64'),
          particles: snow.snow.particles,
          box: canvas,
        }
      );
      expect(whitened).toBeGreaterThan(10);
      expect(errors).toEqual([]);
    });
  });
}

for (const mode of ['zen', 'reduced motion']) {
  test(`snow stays disabled in ${mode}`, async ({ page }) => {
    if (mode === 'zen')
      await page.addInitScript(() => localStorage.setItem('skadi.zenMode', 'true'));
    else await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page);
    await page.clock.runFor(1000);
    const inspection = await state(page);
    expect(inspection.snow.enabled).toBe(false);
    expect(inspection.snow.count).toBe(0);
    expect(inspection.snow.draws).toBe(0);
    await canvasUi(page).getByRole('button', { name: 'Settings', exact: true }).click();
    await page.clock.runFor(32);
    await expect(canvasUi(page).getByText('Game settings', { exact: true })).toBeVisible();
  });
}

for (const [kind, date] of [
  ['snow', '2026-12-25T12:00:00Z'],
  ['sakura', '2027-03-25T12:00:00Z'],
] as const) {
  for (const screen of ['watch-table', 'replay-table']) {
    test(`${kind} stays disabled in ${screen}, including the wall viewport`, async ({ page }) => {
      await open(page, screen, date);
      if (screen === 'replay-table') {
        await canvasUi(page).getByRole('button', { name: 'Pause', exact: true }).click();
        await canvasUi(page).getByRole('button', { name: 'Show wall', exact: true }).click();
      }
      await page.clock.runFor(300);
      const { snow } = await state(page);
      expect(snow.enabled).toBe(false);
      expect(snow.count).toBe(0);
      expect(snow.draws).toBe(0);
      expect(snow.points).toBe(0);
      expect(snow.surfaces).toEqual([]);
      await page.clock.runFor(300);
      expect((await state(page)).snow.steps).toBe(snow.steps);
    });
  }

  test(`${kind} clears on table entry and resumes on return to menus`, async ({ page }) => {
    await page.addInitScript((key) => localStorage.setItem(key, 'true'), `skadi.${kind}Enabled`);
    await open(page, 'game-actions', date);
    const table = await page.evaluate(async () => {
      const path = '/app/testing/sceneInspection.ts';
      return (await import(path)).currentScene().state();
    });
    await page.clock.resume();
    await page.goto(new URL('/screen-preview?embedded=1&screen=home', process.env.SKADI_URL).href);
    await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
    await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 1000));
    await page.clock.runFor(1000);
    const menu = await page.evaluate(async () => {
      const path = '/app/testing/sceneInspection.ts';
      return (await import(path)).currentScene().state();
    });
    expect((await state(page)).snow.count).toBeGreaterThan(0);
    expect((await state(page)).snow.draws).toBeGreaterThan(0);
    await page.evaluate(async (packet) => {
      const path = '/app/testing/sceneInspection.ts';
      (await import(path)).currentScene().client.update(JSON.stringify(packet), performance.now());
    }, table);
    await page.clock.runFor(64);
    const stopped = (await state(page)).snow;
    expect(stopped.enabled).toBe(false);
    expect(stopped.count).toBe(0);
    expect(stopped.draws).toBe(0);
    expect(stopped.points).toBe(0);
    expect(stopped.surfaces).toEqual([]);
    await page.clock.runFor(300);
    expect((await state(page)).snow.steps).toBe(stopped.steps);
    await page.evaluate(async (packet) => {
      const path = '/app/testing/sceneInspection.ts';
      (await import(path)).currentScene().client.update(JSON.stringify(packet), performance.now());
    }, menu);
    await page.clock.runFor(1000);
    const resumed = (await state(page)).snow;
    expect(resumed.enabled).toBe(true);
    expect(resumed.count).toBeGreaterThan(0);
    expect(resumed.draws).toBeGreaterThan(0);
    expect(await page.evaluate((key) => localStorage.getItem(key), `skadi.${kind}Enabled`)).toBe(
      'true'
    );
  });
}

test('container top borders support snow and release it when the container closes', async ({
  page,
}, info) => {
  test.setTimeout(60_000);
  await open(page);
  await canvasUi(page).getByRole('button', { name: 'Settings', exact: true }).click();
  await page.clock.runFor(6000);
  const before = await state(page);
  const outline = await page.evaluate(async () => {
    const path = '/app/testing/sceneInspection.ts';
    const scene = (await import(path)).currentScene();
    const { rect } = JSON.parse(scene.client.controls()).find(
      (control: any) => control.name === 'game-settings-panel'
    );
    return JSON.parse(scene.client.scene_inspect()).panels.find((panel: any) =>
      panel.rect.every((value: number, index: number) => Math.abs(value - rect[index]) < 0.01)
    ).outline as number[][];
  });
  const border = before.snow.surfaces.find(
    (surface) =>
      surface.key.startsWith('container:') &&
      Math.abs(surface.top - outline[0][1]) < 0.01 &&
      Math.abs(surface.left - outline[0][0]) < 0.01
  )!;
  expect(border).toBeTruthy();
  expect(border.left).toBeCloseTo(outline[0][0]);
  expect(border.right).toBeCloseTo(outline[1][0]);
  expect(border.top).toBeCloseTo(outline[0][1]);
  const settled = before.snow.particles.filter((particle) => particle.surface === border.key);
  expect(settled.length).toBeGreaterThan(5);
  await page.screenshot({ path: info.outputPath('snow-on-container.png') });
  await canvasUi(page).getByRole('button', { name: 'Close settings', exact: true }).click();
  await page.clock.runFor(128);
  const after = await state(page);
  expect(after.snow.surfaces.some((surface) => surface.key === border.key)).toBe(false);
  expect(
    after.snow.particles.some(
      (particle) => particle.surface === null && settled.some((old) => old.id === particle.id)
    )
  ).toBe(true);
  // These grains fell together when the window closed. Keep clear of the
  // close-button impulse and verify a small natural spread in their speeds.
  const speeds = after.snow.particles
    .filter(
      (particle) =>
        particle.surface === null &&
        particle.position[0] < 640 &&
        settled.some((old) => old.id === particle.id)
    )
    .map((particle) => particle.velocity[1]);
  expect(speeds.length).toBeGreaterThan(2);
  expect(Math.max(...speeds) - Math.min(...speeds)).toBeGreaterThan(0.25);
  expect(Math.max(...speeds) - Math.min(...speeds)).toBeLessThan(10);
});
