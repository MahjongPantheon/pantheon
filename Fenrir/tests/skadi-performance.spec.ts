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

import { canvasUi, expect } from './utils/skadi-canvas';
import { test } from './utils/addon-test';
import { writeFile } from 'node:fs/promises';
import { clickSceneTile } from './utils/skadi-hud';

declare global {
  interface Window {
    __skadiFadePreparation: { milliseconds: number[]; clones: string[] };
    __skadiPerformance?: {
      reset(): void;
      snapshot(): {
        totalFrames: number;
        frames: Array<{ drawCalls: number; cpuMs: number; gapMs: number; animating: boolean }>;
        gapMs: unknown;
        cpuMs: unknown;
        animationGapMs: unknown;
        shaderCompilations: number;
        environment: { hardwareInstancing: boolean };
        [key: string]: unknown;
      };
    };
  }
}

test('tile draw fades share geometry without deep-cloning mesh state', async ({ page }, info) => {
  test.setTimeout(60_000);
  const inspection = await page.request.get(
    new URL('/app/testing/clickRippleInspection.ts', process.env.SKADI_URL).href
  );
  const engineStore = (await inspection.text()).match(/from ["']([^"']+)["']/)![1];
  const source = await page.request.get(
    new URL('/app/gui/scene/index.ts', process.env.SKADI_URL).href
  );
  const tileStore = (await source.text()).match(/from ["']([^"']*\/tileStore\.ts[^"']*)["']/)![1];
  await page.goto(new URL('/__scene-tests__?profile', process.env.SKADI_URL).href);
  await page.waitForFunction(() => !!window.__skadiPerformance && !!window.__skadiSceneTest);
  await page.evaluate(() => window.__skadiSceneTest.whenIdle());
  await page.getByLabel('Simulate fast bot turns').check();
  await page.evaluate(
    async (paths) => {
      const { EngineStore } = await import(paths.engineStore);
      const { TileStore } = await import(paths.tileStore);
      const scene = EngineStore.LastCreatedScene;
      window.__skadiFadePreparation = { milliseconds: [], clones: [] };
      const metrics = window.__skadiFadePreparation;
      const tiles = Object.getPrototypeOf(TileStore.values(scene)[0]);
      const prepare = tiles.prepareFade;
      tiles.prepareFade = function () {
        const started = performance.now();
        try {
          return prepare.call(this);
        } finally {
          metrics.milliseconds.push(performance.now() - started);
        }
      };
      const prototype = Object.getPrototypeOf(
        scene.meshes.find((mesh: { name: string }) => mesh.name.startsWith('tile_base_instances'))
      );
      const clone = prototype.clone;
      prototype.clone = function (name: string, ...args: unknown[]) {
        if (name.endsWith('_fading')) metrics.clones.push(name);
        return Reflect.apply(clone, this, [name, ...args]);
      };
    },
    { engineStore, tileStore }
  );
  await clickSceneTile(page, 0);
  await page.evaluate(() => window.__skadiSceneTest.whenIdle());
  const metrics = await page.evaluate(() => window.__skadiFadePreparation);
  await info.attach('fade-preparation', {
    body: JSON.stringify(metrics),
    contentType: 'application/json',
  });
  console.log(JSON.stringify({ fadePreparation: metrics }));
  expect(metrics.milliseconds.length).toBeGreaterThan(0);
  expect(metrics.clones).toEqual([]);
});

test('SKADI-018: records bounded real frame timings through a bot turn', async ({
  page,
  request,
}, info) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => {
    errors.push(error.message);
    console.log('Page error:', error.message);
  });
  const url = new URL('/__scene-tests__?profile', process.env.SKADI_URL).toString();
  const response = await request.get(url);
  await expect(response).toBeOK();
  test.skip(
    !(await response.text()).includes('/@vite/client'),
    'Profiling requires the development-only scene harness'
  );
  await page.goto(url);
  await page.waitForFunction(() => !!window.__skadiPerformance && !!window.__skadiSceneTest);
  await expect(canvasUi(page).getByRole('status', { name: 'Loading…', exact: true })).toBeHidden({
    timeout: 60_000,
  });
  await page.evaluate(() => window.__skadiSceneTest.whenIdle());
  await page.getByLabel('Simulate fast bot turns').check();
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Profiler.enable');
  await cdp.send('Profiler.start');
  await page.evaluate(() => window.__skadiPerformance!.reset());
  await page.waitForTimeout(3000); // An intentional idle-frame measurement window.
  const idle = await page.evaluate(() => window.__skadiPerformance!.snapshot());
  await page.evaluate(() => window.__skadiPerformance!.reset());
  await clickSceneTile(page, 0);
  await page.evaluate(() => window.__skadiSceneTest.whenIdle());
  const playback = await page.evaluate(() => window.__skadiPerformance!.snapshot());
  const profile = await cdp.send('Profiler.stop');
  await cdp.detach();
  await writeFile(info.outputPath('cpu.cpuprofile'), JSON.stringify(profile.profile));
  await info.attach('cpu-profile', {
    path: info.outputPath('cpu.cpuprofile'),
    contentType: 'application/json',
  });
  await info.attach('frame-metrics', {
    body: JSON.stringify({ idle, playback }),
    contentType: 'application/json',
  });
  console.log(
    JSON.stringify({
      idle: { frames: idle.totalFrames, gapMs: idle.gapMs, cpuMs: idle.cpuMs },
      playback: {
        frames: playback.totalFrames,
        gapMs: playback.gapMs,
        cpuMs: playback.cpuMs,
        animationGapMs: playback.animationGapMs,
      },
    })
  );
  expect(idle.totalFrames).toBeGreaterThan(0);
  // A structural rendering budget, independent of hardware frame rate. This
  // catches accidentally falling back to one draw per identical tile back.
  if (idle.environment.hardwareInstancing)
    expect(Math.max(...idle.frames.map((frame) => frame.drawCalls))).toBeLessThan(60);
  expect(playback.frames.some((frame) => frame.animating)).toBe(true);
  // The drawing and discarding fades should reuse shaders prepared during loading.
  expect(playback.shaderCompilations).toBe(0);
  expect(playback.frames.every((frame) => frame.drawCalls > 0 && frame.cpuMs >= 0)).toBe(true);
  expect(playback.frames.length).toBeLessThanOrEqual(600);
  expect(errors).toEqual([]);
});

test('SKADI-098: tile batches retain a draw budget with four full rivers and isolated hover', async ({
  page,
  request,
}, info) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const url = new URL('/__scene-tests__?profile', process.env.SKADI_URL).toString();
  const response = await request.get(url);
  await expect(response).toBeOK();
  test.skip(
    !(await response.text()).includes('/@vite/client'),
    'Profiling requires the development-only scene harness'
  );
  await page.goto(url);
  await page.waitForFunction(() => !!window.__skadiPerformance && !!window.__skadiSceneTest);
  await page.evaluate(() => window.__skadiSceneTest.whenIdle());
  const sample = async () => {
    await page.evaluate(() => window.__skadiPerformance!.reset());
    await page.waitForFunction(() => window.__skadiPerformance!.snapshot().totalFrames >= 10);
    return page.evaluate(() => window.__skadiPerformance!.snapshot());
  };
  const opening = await sample();
  await page.evaluate(() => window.__skadiSceneTest.load('late-round'));
  const late = await sample();
  const table = await page.evaluate(() => window.__skadiSceneTest.inspect());
  expect(table.tiles.filter((tile) => tile.visible && tile.zone === 'discard')).toHaveLength(68);
  expect(table.tiles.filter((tile) => tile.visible && tile.zone === 'hand')).toHaveLength(53);
  await page.screenshot({ path: info.outputPath('late-round.png') });
  const point = await page.evaluate(() =>
    window.__skadiSceneTest.pointForTile({ tileId: 4, seat: 0, zone: 'hand' })
  );
  await page.mouse.move(point.x, point.y);
  await expect
    .poll(async () =>
      (await page.evaluate(() => window.__skadiSceneTest.inspect())).tiles
        .filter((tile) => tile.visible && tile.matched)
        .map((tile) => tile.tileId)
        .sort((a, b) => a - b)
    )
    .toEqual([5, 6, 7]);
  const hovered = await sample();
  await page.mouse.move(0, 0);
  await expect
    .poll(async () =>
      (await page.evaluate(() => window.__skadiSceneTest.inspect())).tiles.some(
        (tile) => tile.matched
      )
    )
    .toBe(false);
  for (const [capture, budget] of [
    [opening, 45],
    [late, 45],
    [hovered, 50],
  ] as const) {
    expect(capture.frames.length).toBeGreaterThanOrEqual(10);
    if (capture.environment.hardwareInstancing)
      expect(Math.max(...capture.frames.map((frame) => frame.drawCalls))).toBeLessThan(budget);
  }
  await info.attach('tile-batching-metrics', {
    body: JSON.stringify({ opening, late, hovered }),
    contentType: 'application/json',
  });
  expect(errors).toEqual([]);
});
