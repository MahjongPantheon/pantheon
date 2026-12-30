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

import type { Page } from '@playwright/test';
import { test } from './utils/addon-test';
import { canvasUi, expect } from './utils/skadi-canvas';
import { clickInterface, interfaceControls } from './utils/skadi-interface';
import { skadiSceneInspectionModule } from './utils/skadi-hud';

const first = 'a-moon-small-enough-to-hold';
const second = 'above-the-cloudline';
const third = 'after-the-town-falls-asleep';
const control = async (page: Page, name: string) =>
  (await interfaceControls(page)).find((item) => item.name === name);
const preview = (page: Page) => control(page, 'shop-background-preview');
const spinner = (page: Page) => control(page, 'shop-background-loading');
const refresh = (page: Page) => page.evaluate(() => window.__skadiUi.frame());

async function holdImage(page: Page, id: string) {
  let release!: () => void;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(`**/assets/backgrounds/${id}.avif`, async (route) => {
    await pending;
    await route.continue();
  });
  return release;
}
async function open(page: Page) {
  await page.setViewportSize({ width: 1280, height: 768 });
  await page.addInitScript(() => {
    localStorage.setItem('skadi.snowEnabled', 'false');
    localStorage.setItem('skadi.sakuraEnabled', 'false');
  });
  await page.goto(
    new URL('/screen-preview?embedded=1&screen=shop-backgrounds', process.env.SKADI_URL).href
  );
  await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
}
async function waitImage(page: Page, id: string) {
  await expect
    .poll(async () => {
      await refresh(page);
      return (await preview(page))?.source;
    })
    .toContain(`/backgrounds/${id}.avif`);
}
async function pixels(page: Page) {
  return page.evaluate(async () => {
    const path = '/app/testing/sceneInspection.ts';
    const { client, canvas } = (await import(path)).currentScene();
    client.probe_frames(true);
    await window.__skadiUi.frame();
    client.probe_frames(false);
    const gl = canvas.getContext('webgl2')!;
    const region = JSON.parse(client.controls()).find(
      (item: any) => item.name === 'shop-background-preview-area'
    );
    const [x, y, w, h] = region.rect;
    const ratio = canvas.width / 1280;
    const samples: number[] = [];
    for (const fraction of [0.2, 0.4, 0.7, 0.85]) {
      const rgba = new Uint8Array(4);
      gl.readPixels(
        Math.floor((x + w * fraction) * ratio),
        canvas.height - Math.floor((y + h * 0.7) * ratio) - 1,
        1,
        1,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        rgba
      );
      samples.push(...rgba.slice(0, 3));
    }
    const artwork = JSON.parse(client.controls()).find(
      (item: any) => item.name === 'shop-background-preview'
    );
    return { samples, revision: client.interface_revision(), alpha: artwork?.alpha };
  });
}
function closePixels(actual: number[], expected: number[]) {
  expect(Math.max(...actual.map((value, i) => Math.abs(value - expected[i])))).toBeLessThanOrEqual(
    3
  );
}

test('shop preview spins while loading, fades for 200ms and retargets the visible blend without UI repaints', async ({
  page,
}, info) => {
  test.setTimeout(90000);
  await page.clock.install();
  const releaseFirst = await holdImage(page, first);
  const releaseSecond = await holdImage(page, second);
  const releaseThird = await holdImage(page, third);
  try {
    await open(page);
    await expect.poll(async () => (await spinner(page))?.visible).toBe(true);
    await page.clock.pauseAt(new Date(Date.now() + 1200));
    const area = (await control(page, 'shop-background-preview-area'))!.bounds;
    const bounds = (await spinner(page))!.bounds;
    expect(bounds.x + bounds.width / 2).toBeCloseTo(area.x + area.width / 2, 1);
    expect(bounds.y + bounds.height / 2).toBeCloseTo(area.y + area.height / 2, 1);
    const before = await pixels(page);
    const still = await page.screenshot({ clip: bounds });
    await page.clock.runFor(300);
    const rotated = await page.screenshot({ clip: bounds });
    expect(rotated).not.toEqual(still);
    expect((await pixels(page)).revision).toBe(before.revision);
    await info.attach('shop-preview-loading', { body: rotated, contentType: 'image/png' });
    releaseFirst();
    await waitImage(page, first);
    expect((await spinner(page))!.visible).toBe(false);
    expect((await preview(page))!.alpha).toBe(0);
    const start = await pixels(page);
    closePixels(start.samples, Array.from({ length: 4 }, () => [36, 29, 46]).flat());
    await page.clock.runFor(100);
    const middle = await pixels(page);
    expect(middle.alpha).toBeCloseTo(0.5, 3);
    await page.clock.runFor(120);
    expect((await preview(page))!.alpha).toBe(1);
    const complete = await pixels(page);
    closePixels(
      middle.samples,
      complete.samples.map(
        (value, i) => start.samples[i] * (1 - middle.alpha) + value * middle.alpha
      )
    );
    expect(complete.revision).toBe(start.revision);

    await clickInterface(page, `shop-view-background:${second}`);
    await refresh(page);
    expect((await spinner(page))!.visible).toBe(true);
    expect((await preview(page))!.source).toContain(first);
    closePixels((await pixels(page)).samples, complete.samples);
    releaseSecond();
    await waitImage(page, second);
    closePixels((await pixels(page)).samples, complete.samples);
    await page.clock.runFor(100);
    const halfReplacement = await pixels(page);
    expect(halfReplacement.samples).not.toEqual(complete.samples);
    await clickInterface(page, `shop-view-background:${third}`);
    await refresh(page);
    expect((await spinner(page))!.visible).toBe(true);
    releaseThird();
    await waitImage(page, third);
    expect((await preview(page))!.alpha).toBe(0);
    closePixels((await pixels(page)).samples, halfReplacement.samples);
    await page.clock.runFor(220);
    expect((await preview(page))!.alpha).toBe(1);
    expect((await spinner(page))!.visible).toBe(false);
    await page.screenshot({ path: info.outputPath('shop-preview-complete.png') });
  } finally {
    releaseFirst();
    releaseSecond();
    releaseThird();
    await page.clock.resume();
  }
});

test('shop preview ignores superseded downloads, stops on failure and respects reduced motion', async ({
  page,
}) => {
  test.setTimeout(60000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const releaseFirst = await holdImage(page, first);
  const releaseSecond = await holdImage(page, second);
  try {
    await open(page);
    await expect.poll(async () => (await spinner(page))?.visible).toBe(true);
    const inspectionModule = await skadiSceneInspectionModule(page);
    const staleImage = await page.evaluateHandle(
      async ({ path, id }) =>
        (await import(path))
          .currentScene()
          .client.loaded_image(`backgrounds/${id}.avif`) as HTMLImageElement | null,
      { path: inspectionModule, id: first }
    );
    expect(await staleImage.evaluate((image) => image instanceof HTMLImageElement)).toBe(true);
    await clickInterface(page, `shop-view-background:${second}`);
    await refresh(page);
    releaseSecond();
    await waitImage(page, second);
    expect((await preview(page))!.alpha).toBe(1);
    const staleResponse = page.waitForResponse((response) =>
      response.url().endsWith(`/backgrounds/${first}.avif`)
    );
    releaseFirst();
    await staleResponse;
    await expect
      .poll(() =>
        staleImage.evaluate(
          (image) =>
            !!image?.complete && image.naturalWidth > 0 && !image.hasAttribute('data-skadi-pending')
        )
      )
      .toBe(true);
    await staleImage.dispose();
    await refresh(page);
    expect((await preview(page))!.source).toContain(second);
    await page.route(`**/assets/backgrounds/${third}.avif`, (route) => route.abort());
    const failed = page.waitForEvent('requestfailed', {
      predicate: (request) => request.url().endsWith(`/backgrounds/${third}.avif`),
    });
    await clickInterface(page, `shop-view-background:${third}`);
    await failed;
    await expect.poll(async () => (await spinner(page))?.visible).toBe(false);
    expect((await preview(page))!.source).toContain(second);
    await canvasUi(page).getByRole('tab', { name: 'Tile backs', exact: true }).click();
    expect(await preview(page)).toBeUndefined();
    expect(await spinner(page)).toBeUndefined();
    await canvasUi(page).getByRole('tab', { name: 'Backgrounds', exact: true }).click();
    await waitImage(page, first);
    expect((await preview(page))!.alpha).toBe(1);
  } finally {
    releaseFirst();
    releaseSecond();
  }
});
