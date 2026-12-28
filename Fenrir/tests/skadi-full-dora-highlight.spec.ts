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
import type { Page } from '@playwright/test';
import { canvasUi, expect } from './utils/skadi-canvas';

type Tile = {
  key: string;
  id: number;
  matrix: number[];
  fullDora?: boolean;
  dora: boolean;
  bounds: number[];
  side: number;
  zone: string;
};
type NativeCanvas = HTMLCanvasElement & {
  skadiScene(): { fullDoraHighlight?: boolean; tileAtlasKey: string; tiles: Tile[] };
  skadiState(): {
    currentRound: { doraHighlights: boolean; doraIndicators: number[]; hand: number[] };
  };
  skadiApply(state: object): void;
};
const scene = (page: Page) =>
  page.locator('.applicationCanvas').evaluate((element) => (element as NativeCanvas).skadiScene());
const gold = async (page: Page) => {
  const [x, y, width, height] = (await scene(page)).tiles.find(
    (t) => t.side === 0 && t.zone === 'hand' && t.id === 4
  )!.bounds;
  const screenshot = await page.screenshot({ clip: { x, y, width, height }, scale: 'css' });
  return page.evaluate(async (source) => {
    const image = new Image();
    image.src = 'data:image/png;base64,' + source;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext('2d')!;
    context.drawImage(image, 0, 0);
    const pixels = context.getImageData(0, 0, image.width, image.height).data;
    let count = 0;
    for (let i = 0; i < pixels.length; i += 4)
      if (
        pixels[i] > 150 &&
        pixels[i + 1] > 100 &&
        pixels[i + 1] < pixels[i] * 0.9 &&
        pixels[i + 2] < pixels[i + 1] * 0.85
      )
        count++;
    return count;
  }, screenshot.toString('base64'));
};
test.use({ viewport: { width: 1280, height: 768 }, reducedMotion: 'reduce' });
test('removed full dora highlighting stays unavailable despite an old saved preference', async ({
  page,
}, info) => {
  await page.addInitScript(() => localStorage.setItem('skadi.fullDoraHighlight', 'true'));
  await page.goto(new URL('/__scene-tests__?audio', process.env.SKADI_URL).href);
  await expect.poll(() => page.evaluate(() => !!window.__skadiSceneTest)).toBe(true);
  await page.evaluate(() => window.__skadiSceneTest.whenIdle());
  await page.evaluate(() => window.__skadiSceneTest.previewDora([0]));
  await page.evaluate(() => window.__skadiSceneTest.whenIdle());
  expect((await scene(page)).fullDoraHighlight).toBeUndefined();
  expect((await scene(page)).tiles.every((tile) => tile.fullDora === undefined)).toBe(true);
  const before = await gold(page);
  const ui = canvasUi(page);
  for (const width of [1280, 640]) {
    await page.setViewportSize({ width, height: width === 1280 ? 768 : 480 });
    await ui.getByRole('button', { name: 'Settings', exact: true }).click();
    await expect(
      ui.getByRole('checkbox', { name: 'Full dora highlight', exact: true })
    ).toHaveCount(0);
    await expect(ui.getByRole('checkbox', { name: 'Help popups', exact: true })).toBeVisible();
    await ui.getByRole('button', { name: 'Close settings', exact: true }).click();
  }
  await page.setViewportSize({ width: 1280, height: 768 });
  await page.locator('.applicationCanvas').evaluate((element) => {
    const native = element as NativeCanvas;
    native.skadiApply({ ...native.skadiState(), fullDoraHighlight: true });
  });
  expect(await gold(page)).toBe(before);
  expect((await scene(page)).tiles.some((tile) => tile.dora)).toBe(true);
  await page.screenshot({ path: info.outputPath('dora-without-full-highlight.png') });
});
