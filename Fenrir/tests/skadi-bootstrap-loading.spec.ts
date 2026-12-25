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

import { authUi } from './utils/skadi-auth';
import { test, addonContext } from './utils/addon-test';
import { canvasUi, expect } from './utils/skadi-canvas';

for (const deviceScaleFactor of [1, 2]) {
  test.describe(`loading indicators at ${deviceScaleFactor}x pixel density`, () => {
    test.use({ deviceScaleFactor });

    test('keeps HTML until the logo reaches the plain canvas loader without a blank frame', async ({
      page,
    }) => {
      test.setTimeout(60_000);
      let releaseScripts!: () => void;
      let releaseImages!: () => void;
      let releaseBackground!: () => void;
      const scripts = new Promise<void>((resolve) => {
        releaseScripts = resolve;
      });
      const images = new Promise<void>((resolve) => {
        releaseImages = resolve;
      });
      const background = new Promise<void>((resolve) => {
        releaseBackground = resolve;
      });
      await page.addInitScript(() => {
        let appeared = false;
        const observer = new MutationObserver(() => {
          if (document.getElementById('skadi-bootstrap')) {
            appeared = true;
            return;
          }
          const canvas = document.querySelector<HTMLCanvasElement>('.applicationCanvas');
          if (!appeared || !canvas) return;
          // Read the real framebuffer in the same browser turn as HTML removal.
          const gl = (canvas.getContext('webgl2') ?? canvas.getContext('webgl'))!;
          const pixels = new Uint8Array(32 * 32 * 4);
          gl.readPixels(
            Math.floor((canvas.width * 73) / 1280) - 16,
            canvas.height - Math.floor((canvas.width * 80) / 1280) - 16,
            32,
            32,
            gl.RGBA,
            gl.UNSIGNED_BYTE,
            pixels
          );
          const colors = new Set<number>();
          for (let offset = 0; offset < pixels.length; offset += 4)
            colors.add((pixels[offset] << 16) | (pixels[offset + 1] << 8) | pixels[offset + 2]);
          Object.assign(window, { bootstrapHandoffColors: colors.size });
          observer.disconnect();
        });
        observer.observe(document, { childList: true, subtree: true });
      });
      await page.route('**/*', async (route) => {
        const type = route.request().resourceType();
        if (type === 'script') await scripts;
        if (type === 'image') {
          const url = route.request().url();
          if (url.includes('mahjong-cafe-anime')) await background;
          else if (!url.includes('tile-perch')) await images;
        }
        await route.continue();
      });
      try {
        await page.goto(process.env.SKADI_URL!, { waitUntil: 'commit' });
        const bootstrap = page.locator('#skadi-bootstrap');
        await expect(bootstrap).toBeVisible();
        await expect(bootstrap).toHaveText('');
        const logo = bootstrap.locator('.loading-logo');
        await logo.evaluate((image: HTMLImageElement) => image.decode());
        const bootstrapLogo = (await logo.boundingBox())!;
        const spinner = await bootstrap.locator('.spinner').boundingBox();
        const initialViewport = page.viewportSize()!;
        expect(spinner!.x + spinner!.width / 2).toBe(initialViewport.width / 2);
        expect(spinner!.y + spinner!.height / 2).toBe(initialViewport.height / 2);
        await page.screenshot({ path: test.info().outputPath('initial-loading.png') });
        await expect(page.locator('.applicationCanvas')).toHaveCount(0);
        releaseScripts();
        await expect(page.locator('.applicationCanvas')).toBeVisible({ timeout: 30_000 });
        await page.evaluate(
          () =>
            new Promise<void>((resolve) => {
              requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
            })
        );
        await expect(bootstrap).toHaveCount(0);
        await page.screenshot({ path: test.info().outputPath('plain-canvas-loading.png') });
        releaseBackground();
        await expect(bootstrap).toHaveCount(0);
        expect(
          await page.evaluate(
            () => (window as unknown as { bootstrapHandoffColors: number }).bootstrapHandoffColors
          )
        ).toBeGreaterThan(10);
        await expect(page.locator('#skadi-bootstrap-style')).toHaveCount(0);
        const loading = canvasUi(page).getByRole('status', { name: 'Loading…', exact: true });
        await expect(loading).toBeVisible();
        await expect
          .poll(async () => {
            const mark = (await canvasUi(page).all()).find(
              (control) => control.name === 'loading-logo' && control.visible
            );
            if (!mark) return Infinity;
            return Math.max(
              ...(['x', 'y', 'width', 'height'] as const).map((key) =>
                Math.abs(mark.bounds[key] - bootstrapLogo[key])
              )
            );
          })
          .toBeLessThanOrEqual(1);
        await expect.poll(() => loading.textContent()).toBe('');
        const progress = canvasUi(page).getByRole('progressbar');
        await expect(progress).toBeVisible();
        await expect(progress).toHaveText('');
        for (const viewport of [
          { width: 960, height: 720 },
          { width: 1440, height: 900 },
        ]) {
          await page.setViewportSize(viewport);
          await expect
            .poll(async () => {
              const canvas = (await page.locator('.applicationCanvas').boundingBox())!;
              const bar = await progress.boundingBox();
              return Math.max(
                Math.abs(canvas.x + canvas.width - bar.x - bar.width - 20),
                Math.abs(canvas.y + canvas.height - bar.y - bar.height - 20)
              );
            })
            .toBeLessThanOrEqual(1);
        }
        await page.screenshot({ path: test.info().outputPath('canvas-loading.png') });
        releaseImages();
        await expect(authUi(page).getByRole('button', { name: 'Log in', exact: true })).toBeVisible(
          {
            timeout: 30_000,
          }
        );
        await expect
          .poll(async () =>
            (await canvasUi(page).all()).some(
              (control) => control.name === 'login-logo' && control.visible
            )
          )
          .toBe(true);
        const loginLogo = (await canvasUi(page).all()).find(
          (control) => control.name === 'login-logo'
        )!;
        const canvas = (await page.locator('.applicationCanvas').boundingBox())!;
        expect(Math.abs(loginLogo.bounds.x - canvas.x - (canvas.width * 24) / 1280)).toBeLessThan(
          1
        );
        expect(Math.abs(loginLogo.bounds.y - canvas.y - (canvas.height * 24) / 768)).toBeLessThan(
          1
        );
        await page.screenshot({ path: test.info().outputPath('login-logo.png') });
      } finally {
        releaseScripts();
        releaseBackground();
        releaseImages();
        await page.unrouteAll({ behavior: 'wait' });
      }
    });
  });
}

test('keeps the initial loading screen visible when JavaScript is unavailable', async ({
  browser,
}) => {
  const context = await addonContext(browser, { javaScriptEnabled: false });
  try {
    const page = await context.newPage();
    await page.goto(process.env.SKADI_URL!, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#skadi-bootstrap')).toBeVisible();
    await expect(page.locator('#skadi-bootstrap')).toHaveText('');
    await expect(page.locator('#skadi-bootstrap .spinner')).toBeVisible();
    await expect(page.locator('canvas')).toHaveCount(0);
  } finally {
    await context.close();
  }
});

test('completes the handoff when optional loading artwork fails', async ({ page }) => {
  await page.route(/\/(mahjong-cafe-anime\.avif|tile-perch\.png)(\?|$)/, (route) =>
    route.request().resourceType() === 'image' ? route.abort() : route.continue()
  );
  await page.goto(process.env.SKADI_URL!, { waitUntil: 'domcontentloaded' });
  await expect(authUi(page).getByRole('button', { name: 'Log in', exact: true })).toBeVisible({
    timeout: 30_000,
  });
  await expect(page.locator('#skadi-bootstrap')).toHaveCount(0);
});

test('zooms and pans loading artwork for ten seconds and crossfades for half a second', async ({
  page,
  request,
}) => {
  test.setTimeout(60_000);
  const inspection = await request.get(
    new URL('/app/testing/clickRippleInspection.ts', process.env.SKADI_URL).href
  );
  const engineModule = (await inspection.text()).match(/from ["']([^"']+)["']/)?.[1] ?? '';
  test.skip(!engineModule, 'Requires development GUI inspection');
  await page.setViewportSize({ width: 1280, height: 768 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.addInitScript(() => {
    localStorage.setItem(
      'skadi.shopSelection',
      JSON.stringify({
        personId: 1,
        ids: ['background:above-the-cloudline', 'background:before-the-break'],
      })
    );
  });
  await page.clock.install();
  await page.goto(
    new URL(
      '/screen-preview?embedded=1&screen=canvas-loading&loading-progress=20',
      process.env.SKADI_URL
    ).href
  );
  await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true', {
    timeout: 30_000,
  });
  const artwork = () =>
    page.evaluate(async (path) => {
      const { EngineStore } = await import(path);
      const texture = EngineStore.LastCreatedScene.textures.find(
        (entry: { name: string }) => entry.name === 'skadi_loading'
      );
      const image = texture.getControlByName('loading-background');
      const previous = texture.getControlByName('loading-background-previous');
      const { width, height } = texture.getSize();
      // Capture after drawing: preserveDrawingBuffer is intentionally disabled.
      if (!texture.metadata.loadingFrames) {
        const frames = { pixel: [] as number[], guiPaints: 0 };
        texture.metadata.loadingFrames = frames;
        texture.onEndRenderObservable.add(() => frames.guiPaints++);
        EngineStore.LastCreatedScene.onAfterRenderObservable.add(() => {
          const canvas = EngineStore.LastCreatedEngine.getRenderingCanvas();
          const gl = canvas.getContext('webgl2') ?? canvas.getContext('webgl');
          const pixel = new Uint8Array(8);
          gl.readPixels(
            canvas.width / 2,
            canvas.height / 2,
            1,
            1,
            gl.RGBA,
            gl.UNSIGNED_BYTE,
            pixel.subarray(0, 4)
          );
          gl.readPixels(
            canvas.width / 2,
            Math.floor(canvas.height * 0.7),
            1,
            1,
            gl.RGBA,
            gl.UNSIGNED_BYTE,
            pixel.subarray(4)
          );
          frames.pixel = [...pixel];
        });
      }
      const actual = texture.metadata.loadingFrames.pixel as number[];
      const buffer = document.createElement('canvas');
      buffer.width = width;
      buffer.height = height;
      const paint = buffer.getContext('2d')!;
      for (const control of [previous, image]) {
        if (!control.isVisible || !control.isLoaded) continue;
        // Compare the uploaded bitmap; a separate HTML AVIF decode can shift colors.
        const bitmap = EngineStore.LastCreatedScene.textures
          .find((entry: { name: string }) => entry.name === control.source)
          ?.getInternalTexture()._buffer;
        if (!(bitmap instanceof ImageBitmap) || !bitmap.width)
          throw new Error('Missing prepared loading artwork');
        paint.globalAlpha = control.opacity;
        paint.drawImage(
          bitmap,
          control.sourceLeft,
          control.sourceTop,
          control.sourceWidth,
          control.sourceHeight,
          0,
          0,
          width,
          height
        );
      }
      return {
        source: image.source as string,
        loaded: image.isLoaded as boolean,
        alpha: image.opacity as number,
        guiPaints: texture.metadata.loadingFrames.guiPaints as number,
        previous: previous.source as string,
        previousVisible: previous.isVisible as boolean,
        left: image.sourceLeft as number,
        cropWidth: image.sourceWidth as number,
        cropHeight: image.sourceHeight as number,
        width: (image.domImage?.naturalWidth ?? 0) as number,
        height: (image.domImage?.naturalHeight ?? 0) as number,
        actual,
        expected: [
          ...paint.getImageData(width / 2, height / 2, 1, 1).data,
          ...paint.getImageData(width / 2, Math.ceil(height * 0.3) - 1, 1, 1).data,
        ],
      };
    }, engineModule);
  await expect.poll(async () => (await artwork()).source).toMatch(/backgrounds\//);
  await expect.poll(async () => (await artwork()).previousVisible).toBe(false);
  await page.clock.pauseAt(new Date(Date.now() + 1000));
  const start = await artwork();
  const coverWidth = Math.min(start.width, (start.height * 1280) / 768);
  expect(start.cropWidth).toBeCloseTo(coverWidth / 1.1);
  expect(start.cropWidth / start.cropHeight).toBeCloseTo(1280 / 768);
  await page.screenshot({ path: test.info().outputPath('loading-pan-start.png') });
  await page.clock.runFor(5000);
  const halfway = await artwork();
  expect(halfway.guiPaints - start.guiPaints).toBe(0);
  expect(halfway.source).toBe(start.source);
  expect(start.left - halfway.left).toBeCloseTo((coverWidth - start.cropWidth) / 2, 0);
  await page.screenshot({ path: test.info().outputPath('loading-pan-right.png') });
  const baseLeft = (start.width - coverWidth) / 2;
  const remaining = ((halfway.left - baseLeft) / (coverWidth - start.cropWidth)) * 10000;
  await page.clock.fastForward(Math.ceil(remaining));
  await expect
    .poll(async () => {
      await page.clock.runFor(16);
      return (await artwork()).source;
    })
    .not.toBe(start.source);
  const entering = await artwork();
  expect(entering.loaded).toBe(true);
  expect(entering.previous).toBe(start.source);
  expect(entering.previousVisible).toBe(true);
  expect(entering.alpha).toBeLessThan(0.05);
  await page.clock.runFor(250);
  const blended = await artwork();
  expect(blended.alpha).toBeGreaterThan(0.4);
  expect(blended.alpha).toBeLessThan(0.6);
  for (let channel = 0; channel < 8; channel++)
    expect(Math.abs(blended.actual[channel] - blended.expected[channel])).toBeLessThanOrEqual(2);
  await page.screenshot({ path: test.info().outputPath('loading-crossfade.png') });
  await page.clock.runFor(275);
  const finished = await artwork();
  expect(finished.alpha).toBe(1);
  // Only visibility changes may repaint controls; crop/opacity/vignette stay on the GPU.
  expect(finished.guiPaints - halfway.guiPaints).toBeLessThanOrEqual(2);
  expect(finished.previousVisible).toBe(false);
  await page.screenshot({ path: test.info().outputPath('loading-crossfade-finished.png') });
  const released = await page.evaluate(async (path) => {
    const { EngineStore } = await import(path);
    const engine = EngineStore.LastCreatedEngine;
    const scene = EngineStore.LastCreatedScene;
    const backgrounds = () =>
      scene.textures.filter((texture: { name: string }) => texture.name.includes('/backgrounds/'))
        .length;
    const retained = backgrounds();
    const buffers = scene.textures
      .filter((texture: { name: string }) => texture.name.includes('/backgrounds/'))
      .map(
        (texture: { getInternalTexture(): { _buffer: unknown } }) =>
          texture.getInternalTexture()._buffer
      )
      .filter((buffer: unknown): buffer is ImageBitmap => buffer instanceof ImageBitmap);
    const openBuffers = buffers.filter((buffer: ImageBitmap) => buffer.width > 0).length;
    engine.loadingScreen.hideLoadingUI();
    return {
      retained,
      openBuffers,
      closedBuffers: buffers.filter((buffer: ImageBitmap) => buffer.width === 0).length,
      remaining: backgrounds(),
      visibleLayers: scene.layers.filter(
        (layer: { name: string; isEnabled: boolean }) =>
          layer.name.startsWith('loading-background') && layer.isEnabled
      ).length,
    };
  }, engineModule);
  expect(released.retained).toBeLessThanOrEqual(3);
  expect(released.openBuffers).toBeGreaterThan(0);
  expect(released.closedBuffers).toBe(released.openBuffers);
  expect(released.remaining).toBe(0);
  expect(released.visibleLayers).toBe(0);
});
