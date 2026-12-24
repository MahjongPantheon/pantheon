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

test('native preparation uses a real worker and pins each avatar once for cached playback', async ({
  page,
}) => {
  test.setTimeout(60_000);
  await page.addInitScript(() => {
    const record = {
      requests: [] as string[],
      completed: [] as string[],
      errors: [] as string[],
      avatars: [] as { kind: string; source: string }[],
    };
    (window as any).__preparationRecord = record;
    const NativeWorker = window.Worker;
    window.Worker = class extends NativeWorker {
      private readonly kinds = new Map<number, string>();
      constructor(url: string | URL, options?: WorkerOptions) {
        super(url, options);
        this.addEventListener('message', ({ data }) => {
          const kind = this.kinds.get(data.id);
          if (!kind) return;
          this.kinds.delete(data.id);
          if (data.error) record.errors.push(data.error);
          else record.completed.push(kind);
        });
      }
      override postMessage(message: any, options?: any) {
        if (typeof message?.kind === 'string') {
          this.kinds.set(message.id, message.kind);
          record.requests.push(message.kind);
        }
        super.postMessage(message, options);
      }
    };
    const draw = CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage = function (
      this: CanvasRenderingContext2D,
      ...args: any[]
    ) {
      const image = args[0];
      const source = image?.skadiSource ?? image?.src ?? '';
      if (source.includes('Avatar.avif'))
        record.avatars.push({ kind: image.constructor.name, source });
      return (draw as any).apply(this, args);
    } as typeof draw;
  });
  const requests: string[] = [];
  page.on('request', (request) => {
    if (
      ['image', 'fetch'].includes(request.resourceType()) &&
      request.url().includes('Avatar.avif')
    )
      requests.push(request.url());
  });
  await page.goto(new URL('/__scene-tests__', process.env.SKADI_URL).href);
  await page.waitForFunction(() => window.__skadiSceneTest);
  await page.evaluate(() => window.__skadiSceneTest.whenIdle());
  const worker = page.workers().find((candidate) => candidate.url().includes('preparation.worker'));
  expect(worker).toBeTruthy();
  expect(await worker!.evaluate(() => typeof document)).toBe('undefined');
  const record = await page.evaluate(() => (window as any).__preparationRecord);
  expect(record.errors).toEqual([]);
  expect(record.completed.filter((kind: string) => kind === 'model').length).toBeGreaterThanOrEqual(
    4
  );
  expect(record.completed.filter((kind: string) => kind === 'title')).toHaveLength(6);
  expect(record.avatars.length).toBeGreaterThan(0);
  const pins = record.avatars.filter((draw: { kind: string }) => draw.kind === 'HTMLImageElement');
  expect(pins).toHaveLength(37);
  expect(new Set(pins.map((draw: { source: string }) => draw.source)).size).toBe(37);
  expect(record.avatars.some((draw: { kind: string }) => draw.kind === 'ImageBitmap')).toBe(true);
  expect(requests).toHaveLength(37);
  expect(new Set(requests).size).toBe(37);
});

test('native scene remains functional when preparation workers are unavailable', async ({
  page,
}) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, 'Worker', { value: undefined, configurable: true })
  );
  await page.goto(new URL('/__scene-tests__', process.env.SKADI_URL).href);
  await page.waitForFunction(() => window.__skadiSceneTest);
  await page.evaluate(() => window.__skadiSceneTest.whenIdle());
  const scene = await page.evaluate(() => window.__skadiSceneTest.inspect());
  expect(scene.tiles.filter((tile) => tile.visible)).toHaveLength(53);
  expect(
    scene.tiles.filter((tile) => tile.visible && tile.zone === 'hand' && tile.seat === 0)
  ).toHaveLength(14);
  expect(page.workers()).toHaveLength(0);
});

test('native preparation recovers if a worker stops after startup', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.addInitScript(() => {
    const NativeWorker = window.Worker;
    window.Worker = class extends NativeWorker {
      private failed = false;
      override postMessage(message: any, options?: any) {
        if (message?.kind === 'model' && !this.failed) {
          this.failed = true;
          this.dispatchEvent(
            new ErrorEvent('error', { message: 'Fixture worker stopped', cancelable: true })
          );
          return;
        }
        super.postMessage(message, options);
      }
    };
  });
  await page.goto(new URL('/__scene-tests__', process.env.SKADI_URL).href);
  await page.waitForFunction(() => window.__skadiSceneTest);
  await page.evaluate(() => window.__skadiSceneTest.whenIdle());
  const scene = await page.evaluate(() => window.__skadiSceneTest.inspect());
  expect(scene.tiles.filter((tile) => tile.visible)).toHaveLength(53);
  expect(
    scene.tiles.filter((tile) => tile.visible && tile.zone === 'hand' && tile.seat === 0)
  ).toHaveLength(14);
  expect(errors).toEqual([]);
});

test('native loader retains the bootstrap until a delayed logo actually paints', async ({
  page,
}) => {
  let release!: () => void;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/assets/tile-perch*.png', async (route) => {
    await held;
    await route.continue();
  });
  try {
    await page.goto(process.env.SKADI_URL!, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.__skadiUi);
    await expect
      .poll(() =>
        page.evaluate(() =>
          window.__skadiUi
            .controls()
            .some((control) => control.name === 'loading-background' && control.visible)
        )
      )
      .toBe(true);
    await expect(page.locator('#skadi-bootstrap')).toHaveCount(1);
    release();
    await expect(page.locator('#skadi-bootstrap')).toHaveCount(0);
  } finally {
    release();
    await page.unrouteAll({ behavior: 'wait' });
  }
});
