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
import { writeFileSync } from 'node:fs';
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
      canvas.width = 200;
      canvas.height = 300;
      const context = canvas.getContext('2d')!;
      context.drawImage(image, x, y, 200, 300, 0, 0, 200, 300);
      const [dx, dy] = id >= 88 ? [100, 22] : [18, 150];
      const center = Array.from(context.getImageData(dx, dy, 1, 1).data);
      const edge = Array.from(context.getImageData(dx + 11, dy, 1, 1).data);
      const corner = context.getImageData(187, 8, 7, 9).data;
      let dark = 0;
      for (let i = 0; i < corner.length; i += 4)
        if (corner[i + 3] > 128 && Math.max(corner[i], corner[i + 1], corner[i + 2]) < 100) dark++;
      const miniature = document.createElement('canvas');
      miniature.width = 50;
      miniature.height = 75;
      const mini = miniature.getContext('2d')!;
      mini.drawImage(canvas, 0, 0, 50, 75);
      const pixels = mini.getImageData(Math.floor(dx / 4) - 4, Math.floor(dy / 4) - 4, 9, 9).data;
      let red = 0;
      for (let i = 0; i < pixels.length; i += 4)
        if (pixels[i] > 205 && pixels[i + 1] < 65 && pixels[i + 2] < 65 && pixels[i + 3] > 128)
          red++;
      return { center, edge, dark, red };
    });
  });

test.use({ viewport: { width: 1280, height: 768 }, reducedMotion: 'reduce' });
for (const [style, label] of [
  ['original', 'Warl0ckNet S'],
  ['warlock', 'Warl0ckNet'],
  ['aligned', 'FluffyStuff'],
]) {
  test(`${style} red fives have readable red dots and no corner marks with and without labels, obeying red-dora rules`, async ({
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
        expect(ink[suit * 2].center).not.toEqual([220, 38, 38, 255]);
        expect(ink[suit * 2 + 1].center).toEqual([220, 38, 38, 255]);
        for (const channel of ink[suit * 2 + 1].edge.slice(0, 3))
          expect(channel).toBeGreaterThan(230);
        expect(ink[suit * 2 + 1].edge[3]).toBeGreaterThan(220);
        expect(ink[suit * 2 + 1].red).toBeGreaterThan(7);
        expect(ink[suit * 2].dark).toBe(0);
        expect(ink[suit * 2 + 1].dark).toBe(0);
      }
      const preview = await page.locator('.applicationCanvas').evaluate((element) => {
        const native = element as NativeCanvas;
        const canvas = document.createElement('canvas');
        canvas.width = 720;
        canvas.height = 440;
        const context = canvas.getContext('2d')!;
        context.fillStyle = '#241c2f';
        context.fillRect(0, 0, 720, 440);
        for (const [index, id] of [19, 55, 91].entries()) {
          const {
            image,
            rect: [x, y],
          } = native.skadiTileFace(id);
          context.fillStyle = '#eee9e0';
          context.fillRect(10 + index * 240, 10, 220, 320);
          context.drawImage(image, x, y, 200, 300, 20 + index * 240, 20, 200, 300);
          context.fillRect(110 + index * 240, 350, 40, 60);
          context.drawImage(image, x, y, 200, 300, 110 + index * 240, 350, 40, 60);
        }
        return canvas.toDataURL('image/png').split(',')[1];
      });
      const path = info.outputPath(`red-dots-${style}-${labels}.png`);
      writeFileSync(path, Buffer.from(preview, 'base64'));
      await info.attach(`red-dots-${style}-${labels}`, { path, contentType: 'image/png' });
      await page.screenshot({ path: info.outputPath(`red-marker-${style}-${labels}.png`) });
    }
    await page.locator('.applicationCanvas').evaluate((element) => {
      const native = element as NativeCanvas;
      const state = native.skadiState();
      state.currentRound.redDora = false;
      native.skadiApply(state);
    });
    const ordinary = await markerInk(page);
    for (let suit = 0; suit < 3; suit++) expect(ordinary[suit * 2 + 1]).toEqual(ordinary[suit * 2]);
  });
}
