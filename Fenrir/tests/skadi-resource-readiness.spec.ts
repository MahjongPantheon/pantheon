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
import { expect } from '@playwright/test';

type NativeCanvas = HTMLCanvasElement & {
  skadiScene(): { tileAtlasKey: string };
  skadiTileFace(id: number): { image: HTMLCanvasElement };
};

test('tile artwork is not cached while a downloaded atlas is still decoding', async ({ page }) => {
  await page.addInitScript(() => {
    let release!: () => void;
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    const record = { decoded: false, released: false, earlyDraws: 0, release };
    (window as any).__imageReadiness = record;
    const decode = HTMLImageElement.prototype.decode;
    HTMLImageElement.prototype.decode = async function () {
      await decode.call(this);
      if (!this.src.includes('/tiles/tile-values-original.avif')) return;
      record.decoded = true;
      await held;
      record.released = true;
    };
    const draw = CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage = function (
      this: CanvasRenderingContext2D,
      ...args: any[]
    ) {
      if (args[0]?.src?.includes('/tiles/tile-values-original.avif') && !record.released) {
        record.earlyDraws++;
        return;
      }
      return (draw as any).apply(this, args);
    } as typeof draw;
  });
  await page.goto(new URL('/__scene-tests__', process.env.SKADI_URL).href);
  try {
    await page.waitForFunction(
      () => window.__skadiSceneTest && (window as any).__imageReadiness.decoded
    );
    // Let other resources finish and the loader process their completion.
    await page.evaluate(async () => {
      for (let frame = 0; frame < 5; frame++)
        await new Promise<void>((resolve) => {
          requestAnimationFrame(() => resolve());
        });
    });
    expect(await page.evaluate(() => (window as any).__imageReadiness.earlyDraws)).toBe(0);
    expect(
      await page
        .locator('.applicationCanvas')
        .evaluate((element) => (element as NativeCanvas).skadiScene().tileAtlasKey)
    ).toBe('');
  } finally {
    await page.evaluate(() => (window as any).__imageReadiness.release());
  }
  await page.evaluate(() => window.__skadiSceneTest.whenIdle());
  const ink = await page.locator('.applicationCanvas').evaluate((element) => {
    const { image } = (element as NativeCanvas).skadiTileFace(19);
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext('2d')!;
    context.drawImage(image, 0, 0);
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
    let opaque = 0;
    for (let index = 3; index < pixels.length; index += 4) if (pixels[index] > 200) opaque++;
    return opaque;
  });
  expect(ink).toBeGreaterThan(10_000);
});

test('table textures retry an interrupted GPU upload instead of caching an empty texture', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.addInitScript(() => {
    const attempts = { atlas: 0, back: 0, surface: 0, floor: 0 };
    (window as any).__textureAttempts = attempts;
    const upload = WebGL2RenderingContext.prototype.texImage2D;
    WebGL2RenderingContext.prototype.texImage2D = function (
      this: WebGL2RenderingContext,
      ...args: any[]
    ) {
      const source = args.at(-1);
      const key =
        source instanceof HTMLCanvasElement && source.width === 1856 && source.height === 1660
          ? 'atlas'
          : source instanceof HTMLImageElement
            ? source.src.includes('/cosmetics/back-')
              ? 'back'
              : source.src.includes('/surface/')
                ? 'surface'
                : source.src.endsWith('/floor.avif')
                  ? 'floor'
                  : undefined
            : undefined;
      if (key && ++attempts[key] === 1)
        throw new DOMException('Fixture texture upload interrupted', 'InvalidStateError');
      return (upload as any).apply(this, args);
    } as typeof upload;
  });
  await page.goto(new URL('/__scene-tests__', process.env.SKADI_URL).href);
  await page.waitForFunction(() => window.__skadiSceneTest);
  await page.evaluate(() => window.__skadiSceneTest.whenIdle());
  await expect
    .poll(() => page.evaluate(() => (window as any).__textureAttempts))
    .toEqual({ atlas: 2, back: 2, surface: 2, floor: 2 });
  expect(errors).toEqual([]);
});

test('a transient image decoder failure retries once without downloading the atlas again', async ({
  page,
}) => {
  const downloads: string[] = [];
  page.on('request', (request) => {
    if (request.resourceType() === 'image' && request.url().includes('/tiles/tile-values-'))
      downloads.push(request.url());
  });
  await page.addInitScript(() => {
    const record = { attempts: 0 };
    (window as any).__decodeAttempts = record;
    const decode = HTMLImageElement.prototype.decode;
    HTMLImageElement.prototype.decode = async function () {
      await decode.call(this);
      if (this.src.includes('/tiles/tile-values-original.avif') && ++record.attempts === 1)
        throw new DOMException('Fixture transient decoder failure', 'EncodingError');
    };
  });
  await page.goto(new URL('/__scene-tests__', process.env.SKADI_URL).href);
  await page.waitForFunction(() => window.__skadiSceneTest);
  await page.evaluate(() => window.__skadiSceneTest.whenIdle());
  expect(await page.evaluate(() => (window as any).__decodeAttempts.attempts)).toBe(2);
  expect(
    await page
      .locator('.applicationCanvas')
      .evaluate((element) => (element as NativeCanvas).skadiScene().tileAtlasKey)
  ).toBe('original');
  expect(downloads).toHaveLength(1);
});
