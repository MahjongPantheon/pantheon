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

type NativeCanvas = HTMLCanvasElement & {
  skadiScene(): { tileArtwork: string; tileLabels: boolean };
  skadiState(): { currentRound: { redDora: boolean } };
  skadiApply(state: object): void;
  skadiTileFace(id: number): { image: CanvasImageSource; rect: number[] };
};
const markerInk = (page: Page) =>
  page.locator('.applicationCanvas').evaluate((element) => {
    const native = element as NativeCanvas;
    return [16, 19, 52, 55, 88, 91].map((id) => {
      const {
        image,
        rect: [x, y],
      } = native.skadiTileFace(id);
      const canvas = document.createElement('canvas');
      canvas.width = 7;
      canvas.height = 9;
      const context = canvas.getContext('2d')!;
      context.drawImage(image, x + 187, y + 8, 7, 9, 0, 0, 7, 9);
      const pixels = context.getImageData(0, 0, 7, 9).data;
      let dark = 0;
      for (let i = 0; i < pixels.length; i += 4)
        if (pixels[i + 3] > 128 && Math.max(pixels[i], pixels[i + 1], pixels[i + 2]) < 100) dark++;
      return dark;
    });
  });

test.use({ viewport: { width: 1280, height: 768 }, reducedMotion: 'reduce' });
for (const [style, label] of [
  ['original', 'Warl0ckNet S'],
  ['warlock', 'Warl0ckNet'],
  ['aligned', 'FluffyStuff'],
]) {
  test(`${style} red fives have a non-color marker with and without labels, obeying red-dora rules`, async ({
    page,
  }, info) => {
    await page.goto(new URL('/__scene-tests__?audio', process.env.SKADI_URL).href);
    await expect.poll(() => page.evaluate(() => !!window.__skadiSceneTest)).toBe(true);
    await page.evaluate(() => window.__skadiSceneTest.whenIdle());
    const ui = canvasUi(page);
    await ui.getByRole('button', { name: 'Settings', exact: true }).click();
    await ui.getByRole('radio', { name: label, exact: true }).click();
    await expect
      .poll(() =>
        page
          .locator('.applicationCanvas')
          .evaluate((element) => (element as NativeCanvas).skadiScene().tileArtwork)
      )
      .toBe(style);
    for (const labels of [false, true]) {
      if (labels) {
        await ui.getByRole('checkbox', { name: 'Numbers and letters', exact: true }).click();
        await expect
          .poll(() =>
            page
              .locator('.applicationCanvas')
              .evaluate((element) => (element as NativeCanvas).skadiScene().tileLabels)
          )
          .toBe(true);
      }
      const ink = await markerInk(page);
      for (let suit = 0; suit < 3; suit++) {
        expect(ink[suit * 2]).toBe(0);
        expect(ink[suit * 2 + 1]).toBeGreaterThan(40);
      }
      await page.screenshot({ path: info.outputPath(`red-marker-${style}-${labels}.png`) });
    }
    await page.locator('.applicationCanvas').evaluate((element) => {
      const native = element as NativeCanvas;
      const state = native.skadiState();
      state.currentRound.redDora = false;
      native.skadiApply(state);
    });
    await expect.poll(() => markerInk(page)).toEqual([0, 0, 0, 0, 0, 0]);
  });
}
