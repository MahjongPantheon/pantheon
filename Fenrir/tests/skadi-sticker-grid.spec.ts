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

for (const bond of [false, true])
  test(`complete sticker grid shows every available sticker without scrolling (${bond ? 'bond' : 'main'})`, async ({
    page,
  }, info) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 1280, height: 768 });
    await page.goto(
      new URL('/screen-preview?embedded=1&screen=game-stickers', process.env.SKADI_URL).href
    );
    await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
    const count = await page.locator('.applicationCanvas').evaluate(async (element, unlocked) => {
      const path = '/@fs/var/www/html/Common/stickers.ts';
      const { availableStickers } = await import(path);
      const native = element as HTMLCanvasElement & {
        skadiState(): { stickerAccess: { characterId: string; bondUnlocked: boolean } };
        skadiApply(state: object): void;
      };
      const state = native.skadiState();
      state.stickerAccess = { characterId: 'female7', bondUnlocked: unlocked };
      native.skadiApply(state);
      return availableStickers(state.stickerAccess).length;
    }, bond);
    const ui = canvasUi(page);
    for (const width of [1280, 640]) {
      await page.setViewportSize({ width, height: width === 1280 ? 768 : 420 });
      await page.evaluate(() => window.__skadiUi.frame());
      await expect
        .poll(
          async () =>
            (await ui.getByRole('button', { name: /^Send sticker:/ }).all()).filter(
              (c) => c.inViewport
            ).length
        )
        .toBe(count);
      const controls = await ui.all(),
        panel = controls.find((c) => c.name === 'sticker-panel')!.bounds;
      const choices = controls.filter((c) => c.name.startsWith('sticker:') && c.visible);
      expect(choices).toHaveLength(count);
      expect(controls.some((c) => c.name === 'stickers-scrollbar')).toBe(false);
      for (const choice of choices) {
        expect(choice.bounds.x).toBeGreaterThanOrEqual(panel.x);
        expect(choice.bounds.y).toBeGreaterThanOrEqual(panel.y);
        expect(choice.bounds.x + choice.bounds.width).toBeLessThanOrEqual(panel.x + panel.width);
        expect(choice.bounds.y + choice.bounds.height).toBeLessThanOrEqual(panel.y + panel.height);
      }
      expect(panel.y).toBeGreaterThanOrEqual(0);
      expect(panel.y + panel.height).toBeLessThan(width === 1280 ? 660 : 360);
      await page.screenshot({ path: info.outputPath(`stickers-${bond}-${width}.png`) });
    }
  });
