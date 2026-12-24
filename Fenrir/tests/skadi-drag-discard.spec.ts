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

test.use({ hasTouch: true });
for (const input of ['mouse', 'touch']) {
  test(`${input} drag to discard flies directly from the release point`, async ({
    page,
    context,
  }) => {
    await page.goto(new URL('/__scene-tests__', process.env.SKADI_URL).href);
    await page.waitForFunction(() => (window as any).__skadiSceneTest);
    await page.evaluate(() => (window as any).__skadiSceneTest.whenIdle());
    const from = await page.evaluate(() =>
      (window as any).__skadiSceneTest.pointForTile({ tileId: 40, seat: 0, zone: 'hand' })
    );
    const canvas = await page.locator('.applicationCanvas').boundingBox();
    const drop = {
      x: canvas!.x + (canvas!.width * 650) / 1280,
      y: canvas!.y + (canvas!.height * 520) / 768,
    };
    await page.clock.install();
    await page.clock.pauseAt(new Date(Date.now() + 1000));
    const session = await context.newCDPSession(page);
    try {
      if (input === 'mouse') {
        await page.mouse.move(from.x, from.y);
        await page.mouse.down();
        await page.mouse.move(drop.x, drop.y, { steps: 10 });
      } else {
        await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [from] });
        await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [drop] });
      }
      await page.clock.runFor(64);
      await page.evaluate(() => (window as any).__skadiSceneTest.watchTile(40));
      if (input === 'mouse') await page.mouse.up();
      else await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await page.clock.runFor(640);
      const frames = await page.evaluate(() => (window as any).__skadiSceneTest.tileMotion());
      const flight = frames.filter((frame: any) => frame.flying);
      expect(flight.length).toBeGreaterThan(10);
      for (let axis = 0; axis < 3; axis++)
        expect(flight[0].position[axis]).toBeCloseTo(frames[0].position[axis], 4);
      expect(frames.at(-1).flying).toBe(false);
      const state = await page.evaluate(() => (window as any).__skadiSceneTest.inspect());
      expect(state.actions).toEqual([{ type: 'discard', tile: 40, riichi: false }]);
      expect(state.tiles.find((tile: any) => tile.tileId === 40)).toMatchObject({
        zone: 'discard',
        visible: true,
      });
    } finally {
      await session.detach();
      await page.clock.resume();
    }
  });
}
