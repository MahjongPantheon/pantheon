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

type Tile = { key: string; matrix: number[] };
type NativeCanvas = HTMLCanvasElement & {
  skadiScene(): {
    tileArtwork: string;
    tileModel: string;
    tileLabels: boolean;
    tileAtlasKey: string;
    tiles: Tile[];
  };
  skadiTileFace(id: number): { image: CanvasImageSource; rect: number[] };
};
const scene = (page: Page) =>
  page.locator('.applicationCanvas').evaluate((element) => (element as NativeCanvas).skadiScene());
const ink = (page: Page, id: number, topOnly = false) =>
  page.locator('.applicationCanvas').evaluate(
    (element, input) => {
      const {
        image,
        rect: [x, y, w, h],
      } = (element as NativeCanvas).skadiTileFace(input.id);
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = input.topOnly ? 48 : h;
      const context = canvas.getContext('2d')!;
      context.drawImage(image, x, y, w, canvas.height, 0, 0, w, canvas.height);
      const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
      let dark = 0,
        red = 0,
        white = 0,
        top = 300,
        bottom = -1;
      for (let i = 0; i < pixels.length; i += 4)
        if (pixels[i + 3] > 128) {
          if (Math.max(pixels[i], pixels[i + 1], pixels[i + 2]) < 150) {
            dark++;
            const row = Math.floor(i / 4 / w);
            if (row < 90) {
              top = Math.min(top, row);
              bottom = Math.max(bottom, row);
            }
          }
          if (Math.min(pixels[i], pixels[i + 1], pixels[i + 2]) > 245) white++;
          if (pixels[i] > pixels[i + 1] * 1.5 && pixels[i] > pixels[i + 2] * 1.5) red++;
        }
      return { dark, red, white, labelHeight: Math.max(0, bottom - top + 1) };
    },
    { id, topOnly }
  );

const artwork = (page: Page, capture: boolean) =>
  page.locator('.applicationCanvas').evaluate((element, save) => {
    const native = element as NativeCanvas & { labelReference?: Uint8ClampedArray[] };
    const canvas = document.createElement('canvas');
    canvas.width = 200;
    canvas.height = 300;
    const context = canvas.getContext('2d')!;
    const faces = [16, 19, 52, 55, 88, 91, 124].map((id) => {
      const {
        image,
        rect: [x, y],
      } = native.skadiTileFace(id);
      context.clearRect(0, 0, 200, 300);
      context.drawImage(image, x, y, 200, 300, 0, 0, 200, 300);
      return context.getImageData(0, 0, 200, 300).data;
    });
    if (save) native.labelReference = faces;
    let changed = 0;
    for (const [index, face] of faces.entries()) {
      const before = native.labelReference![index];
      for (let y = 0; y < 300; y++)
        for (let x = 0; x < 200; x++) {
          if (x < 128 && y < 90) continue; // Only the annotation can change here.
          const offset = (y * 200 + x) * 4;
          // Canvas-to-canvas premultiplication can round a translucent channel.
          if (
            [0, 1, 2, 3].some(
              (channel) => Math.abs(face[offset + channel] - before[offset + channel]) > 2
            )
          )
            changed++;
        }
    }
    return changed;
  }, capture);

test.use({ viewport: { width: 1280, height: 768 }, reducedMotion: 'reduce' });

for (const [style, label] of [
  ['original', 'Warl0ckNet S'],
  ['warlock', 'Warl0ckNet'],
  ['aligned', 'FluffyStuff'],
]) {
  test(`${style} numbers and letters share prepared faces, preserve poses and persist`, async ({
    page,
  }, info) => {
    test.setTimeout(60_000);
    await page.goto(new URL('/__scene-tests__?audio', process.env.SKADI_URL).href);
    await expect.poll(() => page.evaluate(() => !!window.__skadiSceneTest)).toBe(true);
    await page.evaluate(() => window.__skadiSceneTest.whenIdle());
    const ui = canvasUi(page);
    await ui.getByRole('button', { name: 'Settings', exact: true }).click();
    await ui.getByRole('radio', { name: label, exact: true }).click();
    await expect.poll(async () => (await scene(page)).tileArtwork).toBe(style);
    const labels = ui.getByRole('checkbox', { name: 'Numbers and letters', exact: true });
    await expect(labels).toHaveAttribute('aria-checked', 'false');
    expect(await ink(page, 124)).toMatchObject({ dark: 0, red: 0 });
    await artwork(page, true);
    const before = (await scene(page)).tiles.map((tile) => [tile.key, tile.matrix]);
    await labels.click();
    await expect.poll(async () => (await scene(page)).tileLabels).toBe(true);
    expect((await scene(page)).tileAtlasKey).toBe(style + ':labels');
    expect((await ink(page, 124)).dark).toBeGreaterThan(100);
    expect((await ink(page, 124)).labelHeight).toBeGreaterThanOrEqual(40);
    expect((await ink(page, 124)).white).toBeGreaterThan(200);
    expect(await artwork(page, false)).toBe(0);
    expect((await ink(page, 19, true)).dark).toBeGreaterThan(20);
    expect((await ink(page, 19)).red).toBeGreaterThan(100);
    expect((await scene(page)).tiles.map((tile) => [tile.key, tile.matrix])).toEqual(before);
    await ui.getByRole('radio', { name: 'Sharp', exact: true }).click();
    await expect.poll(async () => (await scene(page)).tileModel).toBe('sharp');
    expect((await ink(page, 124)).dark).toBeGreaterThan(100);
    expect((await scene(page)).tiles.map((tile) => [tile.key, tile.matrix])).toEqual(before);
    await ui.getByRole('radio', { name: 'Rounded', exact: true }).click();
    await expect.poll(async () => (await scene(page)).tileModel).toBe('rounded');
    await page.screenshot({ path: info.outputPath(`labels-settings-${style}.png`) });
    await ui.getByRole('button', { name: 'Close settings', exact: true }).click();
    await page.screenshot({ path: info.outputPath(`labels-table-${style}.png`) });
    await page.reload();
    await expect.poll(() => page.evaluate(() => !!window.__skadiSceneTest)).toBe(true);
    await page.evaluate(() => window.__skadiSceneTest.whenIdle());
    await expect.poll(async () => (await scene(page)).tileLabels).toBe(true);
    expect((await scene(page)).tileArtwork).toBe(style);
    await ui.getByRole('button', { name: 'Settings', exact: true }).click();
    await expect(labels).toHaveAttribute('aria-checked', 'true');
    await labels.click();
    await expect.poll(async () => (await scene(page)).tileLabels).toBe(false);
    expect((await scene(page)).tileAtlasKey).toBe(style);
    expect(await ink(page, 124)).toMatchObject({ dark: 0, red: 0 });
  });
}

for (const screen of ['watch-table', 'replay-table']) {
  test(`${screen} applies labels in Zen and fits the settings panel`, async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('skadi.zenMode', 'true'));
    await page.goto(
      new URL(`/screen-preview?embedded=1&screen=${screen}`, process.env.SKADI_URL).href
    );
    await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true', {
      timeout: 30_000,
    });
    const ui = canvasUi(page);
    await ui.getByRole('button', { name: 'Settings', exact: true }).click();
    const labels = ui.getByRole('checkbox', { name: 'Numbers and letters', exact: true });
    await labels.click();
    await expect.poll(async () => (await scene(page)).tileLabels).toBe(true);
    expect((await ink(page, 124)).dark).toBeGreaterThan(100);
    const bounds = await labels.boundingBox();
    const panel = (await ui.all()).find(
      (control) => control.name === 'game-settings-panel'
    )!.bounds;
    expect(bounds.y + bounds.height).toBeLessThan(panel.y + panel.height);
    await expect(labels).toHaveAttribute('aria-checked', 'true');
  });
}
