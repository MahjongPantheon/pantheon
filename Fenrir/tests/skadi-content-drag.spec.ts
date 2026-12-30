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
import { stickerOverflow } from './utils/skadi-sticker-overflow';

test.use({ viewport: { width: 1280, height: 800 }, hasTouch: true });
for (const screen of ['characters', 'game-stickers']) {
  for (const input of ['mouse', 'touch']) {
    test(`${screen} content follows every ${input} drag movement without activating items on release`, async ({
      page,
      context,
    }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      if (screen === 'game-stickers') await stickerOverflow(page);
      await page.goto(
        new URL(`/screen-preview?embedded=1&screen=${screen}`, process.env.SKADI_URL).href
      );
      await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
      const name = screen === 'characters' ? 'character-list-scrollbar' : 'stickers-scrollbar';
      const raw = (id: string) =>
        page
          .locator('.applicationCanvas')
          .evaluate(
            (canvas: any, key) => canvas.skadiControls().find((item: any) => item.name === key),
            id
          );
      const bar = await raw(name);
      const controls = await canvasUi(page).all();
      const marker = controls.find((item) =>
        screen === 'characters' ? item.name.startsWith('view-') : item.name.startsWith('sticker:')
      )!;
      const state = () =>
        page.evaluate(async () => {
          const current = (
            document.querySelector('.applicationCanvas') as HTMLCanvasElement & {
              skadiState(): any;
            }
          ).skadiState();
          return JSON.stringify({
            viewed: current.viewed,
            selected: current.collection?.selectedCharacterId,
            stickers: current.stickers,
          });
        });
      const before = await state();
      const at = { x: bar.bounds.x - 24, y: bar.bounds.y + bar.bounds.height * 0.7 };
      const session = await context.newCDPSession(page);
      let held = false;
      try {
        if (input === 'mouse') {
          await page.mouse.move(at.x, at.y);
          await page.mouse.down();
        } else
          await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [at] });
        held = true;
        for (const distance of [40, 42, 44, 43]) {
          if (input === 'mouse') await page.mouse.move(at.x, at.y - distance);
          else
            await session.send('Input.dispatchTouchEvent', {
              type: 'touchMove',
              touchPoints: [{ x: at.x, y: at.y - distance }],
            });
          await expect.poll(async () => (await raw(name)).value).toBe(distance);
          await expect
            .poll(async () =>
              Math.abs((await raw(marker.name)).bounds.y - marker.bounds.y + distance)
            )
            .toBeLessThan(1);
        }
        if (input === 'mouse') await page.mouse.up();
        else await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        held = false;
        await page.evaluate(() => window.__skadiUi.frame());
        expect((await raw(name)).value).toBe(43);
        expect(await state()).toBe(before);
        if (screen === 'game-stickers') {
          const sticker = (await canvasUi(page).all()).find(
            (item) => item.name.startsWith('sticker:') && item.inViewport
          )!;
          const point = {
            x: sticker.bounds.x + sticker.bounds.width / 2,
            y: sticker.bounds.y + sticker.bounds.height / 2,
          };
          if (input === 'mouse') await page.mouse.click(point.x, point.y);
          else await page.touchscreen.tap(point.x, point.y);
          await expect.poll(state).not.toBe(before);
        }
      } finally {
        if (held) {
          if (input === 'mouse') await page.mouse.up();
          else
            await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        }
        await session.detach();
      }
    });
  }
}
