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
import { expect } from './utils/skadi-canvas';
import { clickInterface, interfaceControls } from './utils/skadi-interface';

test('portrait motion reuses cached artwork without repainting the full interface each frame', async ({
  page,
}, info) => {
  test.setTimeout(60000);
  await page.setViewportSize({ width: 1280, height: 768 });
  await page.goto(
    new URL('/screen-preview?embedded=1&screen=characters', process.env.SKADI_URL).href
  );
  await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
  for (const id of ['female2', 'female1']) {
    await clickInterface(page, 'view-' + id);
    await expect
      .poll(
        async () =>
          (await interfaceControls(page)).find((control) => control.name === 'menu-portrait')
            ?.source
      )
      .toContain('/' + id + '.avif');
    await expect
      .poll(
        async () =>
          (await interfaceControls(page)).find((control) => control.name === 'menu-portrait')?.alpha
      )
      .toBe(1);
  }
  const inspection = await page.request.get(
    new URL('/app/testing/clickRippleInspection.ts', process.env.SKADI_URL).href
  );
  const engineStore = (await inspection.text()).match(/from ["']([^"']+)["']/)![1];
  await page.evaluate(async (path) => {
    const { EngineStore } = await import(path);
    const scene = EngineStore.LastCreatedScene;
    const texture = scene.textures.find(
      (entry: { name: string }) => entry.name === 'skadi_application_ui'
    );
    const portrait = texture.getControlByName('menu-portrait');
    const trace = {
      done: false,
      draws: 0,
      samples: [] as Array<{ offset: number; alpha: number; uploads: number }>,
    };
    Object.assign(window, { cachedArtworkTrace: trace });
    const observer = texture.onEndRenderObservable.add(() => trace.draws++);
    let started: number | undefined;
    const capture = () => {
      if (portrait.metadata.characterId === 'female2') {
        started ??= performance.now();
        trace.samples.push({
          offset: portrait.metadata.visualOffsetX ?? 0,
          alpha: portrait.alpha,
          uploads: portrait.metadata.artworkUploads ?? 0,
        });
        if (performance.now() - started > 600) {
          trace.done = true;
          texture.onEndRenderObservable.remove(observer);
          return;
        }
      }
      requestAnimationFrame(capture);
    };
    requestAnimationFrame(capture);
  }, engineStore);
  await clickInterface(page, 'view-female2');
  const recording = () =>
    page.evaluate(
      () =>
        (
          window as unknown as {
            cachedArtworkTrace: {
              done: boolean;
              draws: number;
              samples: Array<{ offset: number; alpha: number; uploads: number }>;
            };
          }
        ).cachedArtworkTrace
    );
  await expect.poll(async () => (await recording()).done).toBe(true);
  const trace = await recording();
  expect(trace.samples.some((sample) => sample.offset > 0 && sample.alpha < 1)).toBe(true);
  expect(trace.samples.at(-1)).toMatchObject({ offset: 0, alpha: 1 });
  expect(trace.draws).toBeLessThanOrEqual(5);
  const moving = trace.samples.filter((sample) => sample.alpha > 0 && sample.alpha < 1);
  expect(moving.length).toBeGreaterThan(0);
  expect(new Set(moving.map((sample) => sample.uploads)).size).toBeLessThanOrEqual(2);
  await page.screenshot({ path: info.outputPath('cached-portrait-final.png') });
  await page.setViewportSize({ width: 960, height: 720 });
  await expect
    .poll(
      async () =>
        (await interfaceControls(page)).find((control) => control.name === 'menu-portrait')?.alpha
    )
    .toBe(1);
  await page.screenshot({ path: info.outputPath('cached-portrait-resized.png') });
});
