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

for (const deviceScaleFactor of [1, 2]) {
  test.describe(`image borders at density ${deviceScaleFactor}`, () => {
    test.use({ viewport: { width: 1280, height: 800 }, deviceScaleFactor });
    for (const [screen, prefix, thickness, color, moves] of [
      ['characters', 'view-female1', 2, [241, 211, 155], true],
      ['settings', 'language:en', 3, [241, 211, 155], false],
      ['shop-backgrounds', 'shop-view-background:', 3, [241, 211, 155], true],
      ['shop-surfaces', 'shop-view-surface:', 1, [101, 84, 111], false],
    ] as const) {
      test(`${screen} clips image corners and paints its border above normal and pressed content`, async ({
        page,
        context,
      }, info) => {
        await context.addCookies([
          { name: 'lng', value: 'en', domain: process.env.COOKIE_DOMAIN!, path: '/' },
        ]);
        await page.emulateMedia({ reducedMotion: 'reduce' });
        // A solid test image makes image bleed distinguishable from artwork and UI colors.
        await page.route(
          (url) =>
            url.pathname.endsWith('.avif') &&
            (url.pathname.endsWith('Avatar.avif') ||
              /\/(flags|surface|backgrounds\/previews)\//.test(url.pathname)),
          async (route) => {
            if (route.request().resourceType() === 'script') return route.continue();
            await route.fulfill({
              contentType: 'image/svg+xml',
              body: '<svg xmlns="http://www.w3.org/2000/svg" width="192" height="192"><path fill="#ff00ff" d="M0 0h192v192H0z"/></svg>',
            });
          }
        );
        const url = new URL(
          `/screen-preview?embedded=1&screen=${screen === 'settings' ? 'home' : screen}&portrait=female1`,
          process.env.SKADI_URL
        );
        await page.goto(url.href);
        await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
        if (screen === 'settings') {
          await canvasUi(page).getByRole('button', { name: 'Settings', exact: true }).click();
          await expect
            .poll(async () =>
              (await canvasUi(page).all()).some((item) => item.name === 'language-image-en')
            )
            .toBe(true);
        }
        await expect
          .poll(async () =>
            (await canvasUi(page).all()).some((item) => item.name.startsWith(prefix))
          )
          .toBe(true);
        const control = (await canvasUi(page).all()).find((item) => item.name.startsWith(prefix))!;
        expect(control).toBeTruthy();
        const box = control.bounds;
        await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
        for (const pressed of [false, true]) {
          if (pressed) await page.mouse.down();
          try {
            await page.evaluate(() => window.__skadiUi.frame());
            const screenshot = await page.screenshot({
              scale: 'css',
              path: info.outputPath(`${pressed ? 'pressed' : 'normal'}.png`),
            });
            const pixels = await page.evaluate(
              async ({ source, bounds, offset, stroke }) => {
                const image = new Image();
                image.src = 'data:image/png;base64,' + source;
                await image.decode();
                const canvas = document.createElement('canvas');
                canvas.width = image.width;
                canvas.height = image.height;
                const ctx = canvas.getContext('2d')!;
                ctx.drawImage(image, 0, 0);
                const { data } = ctx.getImageData(0, 0, image.width, image.height);
                const { x, y, width: w, height: h } = bounds;
                const pixel = (left: number, top: number) => {
                  const at =
                    (Math.floor(top + y + offset) * image.width + Math.floor(left + x + offset)) *
                    4;
                  return Array.from(data.slice(at, at + 3));
                };
                const diagonal: number[][] = [];
                for (let dy = -1; dy <= 1; dy++)
                  for (let dx = -1; dx <= 1; dx++)
                    diagonal.push(pixel(w - stroke / 2 - 4 + dx, stroke / 2 + 4 + dy));
                return {
                  center: pixel(w / 2, h / 2),
                  outside: pixel(w - 3, 2),
                  bottomLeft: pixel(2, h - 3),
                  diagonal,
                };
              },
              {
                source: screenshot.toString('base64'),
                bounds: box,
                offset: pressed && moves ? 2 : 0,
                stroke: thickness,
              }
            );
            expect(pixels.center).toEqual([255, 0, 255]);
            expect(pixels.outside[1] > 10 || pixels.outside[0] < 200).toBe(true);
            expect(
              pixels.diagonal.some((pixel) =>
                pixel.every((value, channel) => Math.abs(value - color[channel]) < 45)
              )
            ).toBe(true);
            if (screen === 'characters')
              expect(
                pixels.bottomLeft.every(
                  (value, channel) => Math.abs(value - [36, 29, 46][channel]) < 24
                )
              ).toBe(true);
          } finally {
            if (pressed) await page.mouse.up();
          }
        }
      });
    }
  });
}
