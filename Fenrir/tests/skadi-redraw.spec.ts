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
import { type Page } from '@playwright/test';
import { canvasUi, expect } from './utils/skadi-canvas';
import { advanceSkadiTime, pauseSkadiTime } from './utils/skadi-clock';

const sceneModules = new WeakMap<Page, string[]>();

async function ready(page: Page, route = '/__scene-tests__', reduced = false) {
  await page.clock.install();
  const modules: string[] = [];
  sceneModules.set(page, modules);
  page.on('request', (request) => {
    if (new URL(request.url()).pathname === '/app/testing/sceneInspection.ts')
      modules.push(request.url());
  });
  await page.emulateMedia({ reducedMotion: reduced ? 'reduce' : 'no-preference' });
  await page.addInitScript(() => {
    localStorage.setItem('skadi.snowEnabled', 'false');
    localStorage.setItem('skadi.sakuraEnabled', 'false');
  });
  await page.goto(new URL(route, process.env.SKADI_URL).href);
  if (route === '/__scene-tests__') {
    await page.waitForFunction(() => !!window.__skadiSceneTest);
    await page.evaluate(() => window.__skadiSceneTest.whenIdle());
  } else {
    await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
    await expect.poll(() => page.evaluate(() => window.__skadiUi.state().headerPhase)).toBe('idle');
  }
  await waitForArtwork(page);
  await pauseSkadiTime(page);
}

async function waitForArtwork(page: Page) {
  await expect
    .poll(() =>
      page.evaluate(
        async (paths) => {
          await window.__skadiUi.frame();
          for (const path of paths) {
            const scene = (await import(path)).currentScene();
            if (scene?.canvas === document.querySelector('.applicationCanvas'))
              return scene.client.assets_ready();
          }
          return false;
        },
        sceneModules.get(page) ?? []
      )
    )
    .toBe(true);
  await page.evaluate(() => window.__skadiUi.frame());
}

const uploads = (page: Page) =>
  page.evaluate(
    () =>
      window.__skadiUi.controls().find((node) => node.name === 'interface-transition')!
        .metadata as unknown as {
        fullUploads: number;
        patchUploads: number;
        uploadedPixels: number;
      }
  );

/** Compare the submitted framebuffer against the same painter forced to redraw
 * the entire HUD at the same timestamp. No screenshot baseline is regenerated. */
async function compareFullPaint(page: Page) {
  return page.evaluate(
    async (paths) => {
      let scene;
      for (const path of paths) {
        const candidate = (await import(path)).currentScene();
        if (candidate?.canvas === document.querySelector('.applicationCanvas')) {
          scene = candidate;
          break;
        }
      }
      if (!scene) throw new Error('The active native scene module is unavailable');
      const { client, canvas } = scene;
      const gl = canvas.getContext('webgl2')!;
      const time = performance.now();
      client.probe_frames(true);
      const read = () => {
        const bytes = new Uint8Array(canvas.width * canvas.height * 4);
        gl.readPixels(0, 0, canvas.width, canvas.height, gl.RGBA, gl.UNSIGNED_BYTE, bytes);
        return bytes;
      };
      client.frame(time, Date.now());
      const partial = read();
      const hits = client.inspect();
      // Unhandled modifier keys request a redraw without changing any UI state.
      client.key('Shift', false);
      client.frame(time, Date.now());
      const full = read();
      client.probe_frames(false);
      let changed = 0;
      let maximum = 0;
      const samples: Array<{ x: number; y: number; partial: number; full: number }> = [];
      for (let n = 0; n < full.length; n++) {
        const difference = Math.abs(partial[n] - full[n]);
        if (difference) {
          changed++;
          if (samples.length < 8)
            samples.push({
              x: Math.floor(n / 4) % canvas.width,
              y: Math.floor(n / 4 / canvas.width),
              partial: partial[n],
              full: full[n],
            });
        }
        maximum = Math.max(maximum, difference);
      }
      return {
        changed,
        maximum,
        sameHits: hits === client.inspect(),
        ...(changed ? { samples } : {}),
      };
    },
    sceneModules.get(page) ?? []
  );
}

for (const width of [640, 1280]) {
  test(`header animation patches preserve full-paint pixels at width ${width}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: (width * 3) / 5 });
    await ready(page, '/screen-preview?embedded=1&screen=home');
    await page.clock.resume();
    await canvasUi(page).getByRole('button', { name: 'Preview player', exact: true }).click();
    await expect.poll(() => page.evaluate(() => window.__skadiUi.state().headerPhase)).toBe('idle');
    await canvasUi(page).getByRole('button', { name: 'Back', exact: true }).click();
    await expect.poll(() => page.evaluate(() => window.__skadiUi.state().headerPhase)).toBe('idle');
    await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 1000));
    await canvasUi(page).getByRole('button', { name: 'Preview player', exact: true }).click();
    await page.clock.runFor(32);
    for (const delay of [32, 96, 96, 96, 96]) {
      const before = await uploads(page);
      await page.clock.runFor(delay);
      const after = await uploads(page);
      expect(after.fullUploads).toBe(before.fullUploads);
      const comparison = await compareFullPaint(page);
      // Direct full/subimage uploads round a handful of antialiased edge
      // channels by at most two 8-bit levels. Keep a strict spatial bound too.
      expect(comparison.maximum).toBeLessThanOrEqual(2);
      expect(comparison.changed).toBeLessThan(width * width * 0.0006);
      expect(comparison.sameHits).toBe(true);
    }
    expect((await uploads(page)).patchUploads).toBeGreaterThan(0);
  });

  test(`drawer animation patches preserve full-paint pixels at width ${width}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: (width * 3) / 5 });
    await ready(page, '/screen-preview?embedded=1&screen=game-stickers');
    for (const label of [
      'Expand automatic play controls',
      'Collapse automatic play controls',
      'Stickers',
      'Stickers',
    ]) {
      await canvasUi(page).getByRole('button', { name: label, exact: true }).click();
      await advanceSkadiTime(page, 224);
      await waitForArtwork(page);
    }
    for (const label of [
      'Expand automatic play controls',
      'Collapse automatic play controls',
      'Stickers',
    ]) {
      await canvasUi(page).getByRole('button', { name: label, exact: true }).click();
      await page.clock.runFor(32);
      for (const delay of [32, 64, 64, 64]) {
        const before = await uploads(page);
        await page.clock.runFor(delay);
        const after = await uploads(page);
        expect(after.fullUploads).toBe(before.fullUploads);
        const comparison = await compareFullPaint(page);
        // Full/subimage uploads round a handful of antialiased edge channels.
        // Geometry and hit targets must remain identical.
        expect(comparison.maximum).toBeLessThanOrEqual(2);
        expect(comparison.changed).toBeLessThan(width * width * 0.0006);
        expect(comparison.sameHits).toBe(true);
      }
    }
    expect((await uploads(page)).patchUploads).toBeGreaterThan(0);
  });
}

test('reduced-motion session results stop repainting as soon as they appear', async ({ page }) => {
  await ready(page, '/__scene-tests__', true);
  await page.evaluate(() => window.__skadiSceneTest.finishSession());
  await page.clock.runFor(32);
  const before = await uploads(page);
  await page.clock.runFor(1600);
  expect(await uploads(page)).toEqual(before);
  await expect(
    canvasUi(page).getByRole('dialog', { name: 'Game results', exact: true })
  ).toBeVisible();
});

test('replay controls preserve unrelated player artwork and idle console snapshots', async ({
  page,
}) => {
  await ready(page);
  await page.evaluate(async () => {
    const path = '/app/testing/sceneInspection.ts';
    const scene = (await import(path)).currentScene();
    const state = scene.state();
    state.replay = { epoch: 1, phase: 'table', cursor: 1, round: 0, playing: false };
    scene.client.update(JSON.stringify(state), performance.now());
  });
  await page.clock.runFor(500);
  const counters = () =>
    page.evaluate(async () => {
      const path = '/app/testing/sceneInspection.ts';
      const { client } = (await import(path)).currentScene();
      const state = JSON.parse(client.scene_inspect());
      return { players: state.playerArtworkVersions, console: state.consoleRevisions };
    });
  const before = await counters();
  const control = await page.evaluate(
    () => window.__skadiUi.controls().find((node) => node.label === 'Next turn')!.bounds
  );
  await page.mouse.move(control.x + control.width / 2, control.y + control.height / 2);
  await page.clock.runFor(32);
  expect(await counters()).toEqual(before);
  await canvasUi(page).getByRole('button', { name: 'Expand replay controls', exact: true }).click();
  await page.clock.runFor(500);
  expect(await counters()).toEqual(before);
  await page.clock.runFor(500);
  expect(await counters()).toEqual(before);
});
