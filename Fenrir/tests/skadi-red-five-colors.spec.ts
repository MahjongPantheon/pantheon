/* This file is part of Pantheon. SPDX-License-Identifier: GPL-3.0-or-later */

import { test } from './utils/addon-test';
import { expect } from '@playwright/test';

test.use({ addonEnabled: false });

for (const style of ['original', 'aligned', 'warlock']) {
  for (const labels of [false, true]) {
    // Case: ../testcases/skadi-117-red-five-colors.md
    test(`SKADI-117: ${style} red-five dots match their ink ${labels ? 'with' : 'without'} labels`, async ({
      page,
    }) => {
      await page.addInitScript(
        ({ artwork, annotated }) => {
          localStorage.setItem('skadi.tileArtwork', artwork);
          localStorage.setItem('skadi.tileLabels', String(annotated));
        },
        { artwork: style, annotated: labels }
      );
      await page.goto(
        new URL('/screen-preview?embedded=1&screen=game-table', process.env.SKADI_URL).href
      );
      await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
      await expect
        .poll(() =>
          page
            .locator('.applicationCanvas')
            .evaluate((element) =>
              (element as HTMLCanvasElement & { skadiScene(): object }).skadiScene()
            )
        )
        .toMatchObject({
          tileArtwork: style,
          tileLabels: labels,
          tileAtlasKey: style + (labels ? ':labels' : ''),
        });
      const colors = await page.locator('.applicationCanvas').evaluate((element) => {
        const native = element as HTMLCanvasElement & {
          skadiTileFace(id: number): { image: CanvasImageSource; rect: number[] };
        };
        const read = (id: number) => {
          const {
            image,
            rect: [x, y, width, height],
          } = native.skadiTileFace(id);
          const tile = document.createElement('canvas');
          tile.width = width;
          tile.height = height;
          const context = tile.getContext('2d')!;
          context.drawImage(image, x, y, width, height, 0, 0, width, height);
          return context.getImageData(0, 0, width, height).data;
        };
        return [19, 55, 91].map((id) => {
          const [dx, dy] = id === 91 ? [100, 22] : [18, 150];
          const pixels = read(id);
          const normal = read(id - 2);
          const at = (data: Uint8ClampedArray) =>
            Array.from(data.slice((dy * 200 + dx) * 4, (dy * 200 + dx) * 4 + 4));
          const pigment = new Map<string, number>();
          for (let offset = 0; offset < pixels.length; offset += 4) {
            const x = (offset / 4) % 200;
            const y = Math.floor(offset / 4 / 200);
            if (Math.hypot(x - dx, y - dy) < 16) continue;
            const [r, g, b, a] = pixels.subarray(offset, offset + 4);
            if (a === 255 && r > g * 1.5 && r > b * 1.5) {
              const key = `${r},${g},${b}`;
              pigment.set(key, (pigment.get(key) ?? 0) + 1);
            }
          }
          const [ink, count] = [...pigment.entries()].sort((a, b) => b[1] - a[1])[0];
          return {
            id,
            dot: at(pixels),
            normal: at(normal),
            ink: ink.split(',').map(Number),
            count,
          };
        });
      });
      for (const tile of colors) {
        expect(tile.count).toBeGreaterThan(100);
        expect(tile.dot.slice(0, 3), `red-five ${tile.id}`).toEqual(tile.ink);
        expect(tile.dot[3]).toBe(255);
        expect(tile.normal).not.toEqual(tile.dot);
      }
    });
  }
}
