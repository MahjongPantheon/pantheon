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
import { interfaceControls } from './utils/skadi-interface';

test('challenge portraits reuse the home entrance and cached pixels, mirrored on the left', async ({
  page,
}, info) => {
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 1280, height: 768 });
  await page.clock.install();
  await page.goto(
    new URL('/screen-preview?embedded=1&screen=home&portrait=female3', process.env.SKADI_URL).href
  );
  await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
  const portrait = async () =>
    (await interfaceControls(page)).find((control) => control.name === 'menu-portrait')!;
  await expect.poll(async () => (await portrait())?.alpha).toBe(1);
  const home = await portrait();
  await page.clock.pauseAt(new Date(Date.now() + 1000));
  expect((await portrait()).alpha).toBe(1);

  const pixels = await page.evaluate(async () => {
    const path = '/app/testing/sceneInspection.ts';
    const scene = (await import(path)).currentScene();
    const artwork = scene.controls().find((control: any) => control.name === 'menu-portrait');
    const image = new Image();
    image.src = artwork.source;
    await image.decode();
    const mask = document.createElement('canvas');
    mask.width = 1280;
    mask.height = 768;
    const context = mask.getContext('2d')!;
    const [left, top, width, height] = artwork.rect;
    context.drawImage(image, left, top, width, height);
    const alpha = context.getImageData(0, 0, 1280, 768).data;
    // Read the live framebuffer in the same turn as a native frame.
    scene.client.update(JSON.stringify(scene.state()), performance.now());
    await window.__skadiUi.frame();
    const gl = scene.canvas.getContext('webgl2')!;
    const rgba = new Uint8Array(1280 * 768 * 4);
    gl.readPixels(0, 0, 1280, 768, gl.RGBA, gl.UNSIGNED_BYTE, rgba);
    const samples: Array<{ x: number; y: number; rgb: number[] }> = [];
    for (let y = 160; y < 600; y += 12)
      for (let x = 660; x < 1260; x += 12)
        // The AVIF's solid regions decode to alpha 252–255.
        if (alpha[(y * 1280 + x) * 4 + 3] >= 252) {
          const at = ((767 - y) * 1280 + x) * 4;
          samples.push({ x: 1279 - x, y, rgb: Array.from(rgba.slice(at, at + 3)) });
        }
    return samples;
  });
  expect(pixels.length).toBeGreaterThan(150);
  expect(pixels.some((pixel) => pixel.rgb.some((value) => value > 150))).toBe(true);
  await page.evaluate(async () => {
    const path = '/app/testing/sceneInspection.ts';
    const scene = (await import(path)).currentScene();
    const state = scene.state();
    state.screen = 'draw-result';
    state.draw = {
      characterId: 'female3',
      speech: 'I’ve put the good tea on. Let’s see which of us forgets to drink it.',
      challenge: { characterId: 'female3', status: 'OFFERED' },
    };
    scene.client.update(JSON.stringify(state), performance.now());
  });
  await page.clock.runFor(32);
  const initial = await portrait();
  expect(initial.metadata).toMatchObject({ mirrored: true, duration: 400 });
  expect(initial.alpha).toBeLessThan(0.1);
  expect(initial.metadata!.visualOffsetX).toBeLessThan(-100);
  await page.clock.runFor(192);
  const midway = await portrait();
  expect(midway.alpha).toBeGreaterThan(0.3);
  expect(midway.alpha).toBeLessThan(0.8);
  expect(midway.metadata!.visualOffsetX).toBeGreaterThan(initial.metadata!.visualOffsetX!);
  await page.clock.runFor(224);
  const final = await portrait();
  expect(final.alpha).toBe(1);
  expect(final.metadata!.visualOffsetX).toBeCloseTo(0);
  expect(final.metadata!.artworkUploads).toBe(home.metadata!.artworkUploads);
  expect(final.bounds.width).toBeCloseTo(home.bounds.width, 3);
  expect(final.bounds.height).toBeCloseTo(home.bounds.height, 3);
  expect(final.bounds.y).toBeCloseTo(home.bounds.y, 3);
  expect(final.bounds.x).toBeCloseTo(1280 - home.bounds.x - home.bounds.width, 3);
  const difference = await page.evaluate(async (samples) => {
    const path = '/app/testing/sceneInspection.ts';
    const scene = (await import(path)).currentScene();
    scene.client.update(JSON.stringify(scene.state()), performance.now());
    await window.__skadiUi.frame();
    const gl = document
      .querySelector<HTMLCanvasElement>('.applicationCanvas')!
      .getContext('webgl2')!;
    const rgba = new Uint8Array(1280 * 768 * 4);
    gl.readPixels(0, 0, 1280, 768, gl.RGBA, gl.UNSIGNED_BYTE, rgba);
    let matched = 0;
    for (const { x, y, rgb } of samples) {
      const at = ((767 - y) * 1280 + x) * 4;
      if (rgb.every((value, i) => Math.abs(value - rgba[at + i]) <= 4)) matched++;
    }
    return {
      matched: matched / samples.length,
      samples: samples.slice(0, 3).map(({ x, y, rgb }) => ({
        x,
        y,
        expected: rgb,
        actual: Array.from(rgba.slice(((767 - y) * 1280 + x) * 4, ((767 - y) * 1280 + x) * 4 + 3)),
      })),
    };
  }, pixels);
  await page.screenshot({ path: info.outputPath('mirrored-challenge.png') });
  expect(difference.matched, JSON.stringify(difference.samples)).toBeGreaterThan(0.98);
  await page.evaluate(async () => {
    const path = '/app/testing/sceneInspection.ts';
    const scene = (await import(path)).currentScene();
    const state = scene.state();
    state.draw.challenge.status = 'WON';
    scene.client.update(JSON.stringify(state), performance.now());
  });
  await page.clock.runFor(32);
  expect((await portrait()).alpha).toBeLessThan(0.1);
  await page.clock.runFor(416);
  expect((await portrait()).metadata!.artworkUploads).toBe(home.metadata!.artworkUploads);
  await page.evaluate(async () => {
    const path = '/app/testing/sceneInspection.ts';
    const scene = (await import(path)).currentScene();
    const state = scene.state();
    state.screen = 'home';
    scene.client.update(JSON.stringify(state), performance.now());
  });
  await page.clock.runFor(32);
  expect((await portrait()).metadata!.mirrored).toBe(false);
  expect((await portrait()).metadata!.visualOffsetX).toBeGreaterThan(100);
  await page.clock.runFor(416);
  expect((await portrait()).bounds).toEqual(home.bounds);
});
