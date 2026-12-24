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

test.use({ hasTouch: true });
for (const input of ['mouse', 'touch']) {
  test(`character scrollbar follows ${input} dragging and stays in sync with wheel and keys`, async ({
    page,
    context,
  }, info) => {
    await page.goto(
      new URL('/screen-preview?embedded=1&screen=characters', process.env.SKADI_URL).href
    );
    await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
    const ui = canvasUi(page);
    const bar = ui.getByRole('scrollbar', { name: 'My team', exact: true });
    await expect(bar).toBeVisible();
    const thumb = async () =>
      (await ui.all()).find((item) => item.name === 'character-list-scrollbar-thumb')!.bounds;
    const value = async () => Number((await bar.snapshot()).value);
    const maximum = () =>
      page
        .locator('.applicationCanvas')
        .evaluate(
          (canvas: any) =>
            canvas.skadiControls().find((item: any) => item.name === 'character-list-scrollbar')
              .max as number
        );
    const initial = await page.evaluate(() => (window as any).__skadiUi.state());
    const track = await bar.boundingBox();
    const start = await thumb();
    const at = { x: start.x + start.width / 2, y: start.y + start.height / 4 };
    const session = await context.newCDPSession(page);
    let dragging = false;
    try {
      if (input === 'mouse') {
        await page.mouse.move(at.x, at.y);
        await page.mouse.down();
        dragging = true;
        await page.mouse.move(at.x, at.y + 60, { steps: 4 });
      } else {
        await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [at] });
        dragging = true;
        await session.send('Input.dispatchTouchEvent', {
          type: 'touchMove',
          touchPoints: [{ ...at, y: at.y + 60 }],
        });
      }
      await expect.poll(value).toBeGreaterThan(0);
      await expect.poll(async () => Math.abs((await thumb()).y - start.y - 60)).toBeLessThan(2);
      if (input === 'mouse') await page.mouse.move(at.x, track.y + track.height);
      else
        await session.send('Input.dispatchTouchEvent', {
          type: 'touchMove',
          touchPoints: [{ ...at, y: track.y + track.height }],
        });
      await expect.poll(value).toBe(await maximum());
      if (input === 'mouse') await page.mouse.up();
      else await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      dragging = false;
      const after = await page.evaluate(() => (window as any).__skadiUi.state());
      expect(after.viewed).toBe(initial.viewed);
      expect(after.selected).toBe(initial.selected);
      const list = (await ui.all()).find((item) => item.name === 'character-list')!.bounds;
      await page.mouse.move(list.x + list.width / 2, list.y + list.height / 2);
      await page.mouse.wheel(0, -120);
      await expect.poll(value).toBeLessThan(await maximum());
      await bar.press('Home');
      await expect.poll(value).toBe(0);
      await page.mouse.click(track.x + track.width / 2, track.y + track.height - 4);
      await expect.poll(value).toBeGreaterThan(0);
      expect(await value()).toBeLessThan(await maximum());
      await bar.press('End');
      await expect.poll(value).toBe(await maximum());
      await page.screenshot({ path: info.outputPath(`character-scrollbar-${input}.png`) });
    } finally {
      if (dragging) {
        if (input === 'mouse') await page.mouse.up();
        else await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      }
      await session.detach();
    }
  });
}
