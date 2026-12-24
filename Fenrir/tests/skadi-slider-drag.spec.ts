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
  test(`volume slider follows ${input} movement before release`, async ({ page, context }) => {
    await page.goto(new URL('/__scene-tests__?audio', process.env.SKADI_URL).href);
    await page.waitForFunction(() => (window as any).__skadiSceneTest);
    await page.evaluate(() => (window as any).__skadiSceneTest.whenIdle());
    const ui = canvasUi(page);
    await ui.getByRole('button', { name: 'Settings', exact: true }).click();
    const slider = ui.getByRole('slider', { name: 'Effects volume', exact: true });
    await expect(slider).toBeVisible();
    const bounds = await slider.boundingBox();
    const y = bounds.y + bounds.height / 2;
    const at = (fraction: number) => bounds.x + fraction * bounds.width;
    const session = await context.newCDPSession(page);
    try {
      if (input === 'mouse') {
        await page.mouse.move(at(0.2), y);
        await page.mouse.down();
        await page.mouse.move(at(0.8), y, { steps: 4 });
      } else {
        await session.send('Input.dispatchTouchEvent', {
          type: 'touchStart',
          touchPoints: [{ x: at(0.2), y }],
        });
        await session.send('Input.dispatchTouchEvent', {
          type: 'touchMove',
          touchPoints: [{ x: at(0.8), y }],
        });
      }
      await expect
        .poll(() =>
          page.evaluate(() => JSON.parse(localStorage.getItem('skadi.audio')!).effectsVolume)
        )
        .toBe(0.8);
      await expect.poll(async () => Number((await slider.snapshot()).value)).toBe(0.8);
      if (input === 'mouse') await page.mouse.move(at(0.35), y);
      else
        await session.send('Input.dispatchTouchEvent', {
          type: 'touchMove',
          touchPoints: [{ x: at(0.35), y }],
        });
      await expect
        .poll(() =>
          page.evaluate(() => JSON.parse(localStorage.getItem('skadi.audio')!).effectsVolume)
        )
        .toBe(0.35);
    } finally {
      if (input === 'mouse') await page.mouse.up();
      else await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await session.detach();
    }
  });
}
