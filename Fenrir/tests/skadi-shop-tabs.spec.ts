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
import { interfaceControls } from './utils/skadi-interface';

const categories = [
  ['riichiStick', 'Riichi sticks'],
  ['tileBack', 'Tile backs'],
  ['background', 'Backgrounds'],
  ['tableSurface', 'Table surfaces'],
  ['magicTools', 'Magic tools'],
] as const;

for (const width of [1280, 640]) {
  test(`shop uses joined tabs with one keyboard stop at width ${width}`, async ({
    page,
    context,
  }, info) => {
    await context.addCookies([
      { name: 'lng', value: 'en', domain: process.env.COOKIE_DOMAIN!, path: '/' },
    ]);
    await page.setViewportSize({ width, height: width === 1280 ? 800 : 420 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(
      new URL('/screen-preview?embedded=1&screen=shop-sticks', process.env.SKADI_URL).href
    );
    await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
    const ui = canvasUi(page);
    const tab = (label: string) => ui.getByRole('tab', { name: label, exact: true });
    for (const [kind, label] of categories) {
      await tab(label).click();
      await expect(tab(label)).toHaveAttribute('aria-selected', 'true');
      await page.evaluate(() => window.__skadiUi.frame());
      const controls = await ui.all();
      const tabs = controls.filter((item) => item.role === 'tab');
      expect(tabs.map((item) => item.label)).toEqual(categories.map(([, title]) => title));
      expect(tabs.filter((item) => item.selected).map((item) => item.label)).toEqual([label]);
      const frame = controls.find((item) => item.name === 'shop')!;
      const body = controls.find((item) => item.role === 'tabpanel')!;
      expect(body.name).toBe(`shop-page-${kind}`);
      expect(frame.ancestors).toContain(controls.find((item) => item.name === 'shop-dialog')!.id);
      const scale = (await page.locator('.applicationCanvas').boundingBox())!.width / 1280;
      const bottom = tabs[0].bounds.y + tabs[0].bounds.height;
      expect(tabs[0].bounds.x).toBeCloseTo(frame.bounds.x, 0);
      expect(tabs.at(-1)!.bounds.x + tabs.at(-1)!.bounds.width).toBeCloseTo(
        frame.bounds.x + frame.bounds.width,
        0
      );
      for (const header of tabs)
        expect(header.bounds.y + header.bounds.height).toBeCloseTo(bottom, 0);
      for (let index = 1; index < tabs.length; index++)
        expect(tabs[index].bounds.x).toBeCloseTo(
          tabs[index - 1].bounds.x + tabs[index - 1].bounds.width,
          0
        );
      expect(body.bounds.x - frame.bounds.x).toBeCloseTo(16 * scale, 0);
      expect(body.bounds.y - bottom).toBeCloseTo(16 * scale, 0);
      expect(frame.bounds.y + frame.bounds.height - body.bounds.y - body.bounds.height).toBeCloseTo(
        16 * scale,
        0
      );
      if (kind === 'magicTools') {
        await expect(ui.getByText('Silver lucky ticket', { exact: true })).toBeVisible();
        await expect(ui.getByText('Gold lucky ticket', { exact: true })).toBeVisible();
      }
      if (kind === 'background') {
        const selector = controls.find((item) => item.name === 'shop-list-background')!;
        expect(Math.abs(selector.bounds.width - 547 * 0.7 * scale)).toBeLessThanOrEqual(1);
        const pictures = controls.filter((item) => item.name.startsWith('shop-view-background:'));
        expect(new Set(pictures.map((item) => item.bounds.x)).size).toBe(2);
        expect(pictures[0].bounds.y).toBe(pictures[1].bounds.y);
        expect(pictures[2].bounds.x).toBe(pictures[0].bounds.x);
        expect(pictures[2].bounds.y).toBeGreaterThan(pictures[0].bounds.y);
        await expect
          .poll(
            async () =>
              (await interfaceControls(page)).find(
                (item) => item.name === 'shop-background-preview'
              )?.naturalWidth ?? 0
          )
          .toBeGreaterThan(0);
        const pixels = await page.evaluate(async () => {
          const path = '/app/testing/sceneInspection.ts';
          const scene = (await import(path)).currentScene();
          const preview = JSON.parse(scene.client.controls()).find(
            (item: any) =>
              item.semanticName === 'shop-background-preview' ||
              item.name === 'shop-background-preview'
          );
          const actual = scene.canvas;
          const drawing = actual.getContext('webgl2')!;
          const image = new Image();
          image.src = preview.source;
          await image.decode();
          // Use decoded RGBA as the reference for prepared GPU artwork. Direct
          // HTML AVIF downsampling can instead scale YUV planes before conversion.
          const decoded = await createImageBitmap(await (await fetch(image.src)).blob());
          const rgba = document.createElement('canvas');
          rgba.width = decoded.width;
          rgba.height = decoded.height;
          rgba.getContext('2d')!.drawImage(decoded, 0, 0);
          decoded.close();
          const [x, y, w, h] = preview.metadata.viewport;
          const fit = Math.min(w / image.naturalWidth, h / image.naturalHeight);
          const fittedWidth = image.naturalWidth * fit;
          const fittedHeight = image.naturalHeight * fit;
          const left = x + (w - fittedWidth) / 2;
          const top = y + h - fittedHeight;
          const expected = document.createElement('canvas');
          expected.width = actual.width;
          expected.height = actual.height;
          const reference = expected.getContext('2d')!;
          const ratio = actual.width / 1280;
          reference.scale(ratio, ratio);
          reference.drawImage(rgba, left, top, fittedWidth, fittedHeight);
          scene.client.probe_frames(true);
          await window.__skadiUi.frame();
          scene.client.probe_frames(false);
          let difference = 0;
          for (let row = 1; row < 8; row++)
            for (let column = 1; column < 8; column++) {
              const px = Math.floor((left + (fittedWidth * column) / 8) * ratio);
              const py = Math.floor((top + (fittedHeight * row) / 8) * ratio);
              const a = new Uint8Array(4);
              drawing.readPixels(
                px,
                actual.height - py - 1,
                1,
                1,
                drawing.RGBA,
                drawing.UNSIGNED_BYTE,
                a
              );
              const b = reference.getImageData(px, py, 1, 1).data;
              for (let channel = 0; channel < 3; channel++)
                difference = Math.max(difference, Math.abs(a[channel] - b[channel]));
            }
          return {
            difference,
            crop: preview.crop,
            width: image.naturalWidth,
            height: image.naturalHeight,
          };
        });
        expect(pixels.crop).toEqual([0, 0, pixels.width, pixels.height]);
        expect(pixels.difference).toBeLessThanOrEqual(3);
      }
      await page.screenshot({ path: info.outputPath(`shop-${kind}-${width}.png`) });
    }

    let active = 'Magic tools';
    for (const [key, next] of [
      ['Home', 'Riichi sticks'],
      ['ArrowLeft', 'Magic tools'],
      ['ArrowRight', 'Riichi sticks'],
      ['End', 'Magic tools'],
      ['ArrowLeft', 'Table surfaces'],
    ]) {
      await tab(active).press(key);
      await expect(tab(next)).toHaveAttribute('aria-selected', 'true');
      await expect(tab(next)).toBeFocused();
      active = next;
    }
    await page.keyboard.press('Tab');
    await expect
      .poll(async () => {
        const controls = await ui.all();
        return controls.some((item) => item.focused && item.enabled && item.role !== 'tab');
      })
      .toBe(true);
    expect((await ui.all()).some((item) => item.role === 'tab' && item.focused)).toBe(false);
    await page.keyboard.press('Shift+Tab');
    await expect(tab(active)).toBeFocused();
  });
}
