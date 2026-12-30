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

for (const style of ['original', 'aligned', 'warlock']) {
  test(`${style} tile artwork stays readable in all suits at normal and compact sizes`, async ({
    page,
    request,
  }) => {
    test.setTimeout(90_000);
    const url = new URL('/__scene-tests__', process.env.SKADI_URL).href;
    test.skip(
      !(await (await request.get(url)).text()).includes('/@vite/client'),
      'Development inspection required'
    );
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.addInitScript((value) => localStorage.setItem('skadi.tileArtwork', value), style);
    await page.goto(url);
    await page.waitForFunction(() => !!(window as any).__skadiSceneTest);
    await page.evaluate(() => (window as any).__skadiSceneTest.whenIdle());
    for (const start of [0, 9, 18]) {
      await page.evaluate((first) => {
        const canvas = document.querySelector('.applicationCanvas') as HTMLCanvasElement & {
          skadiState(): any;
          skadiApply(state: any): void;
        };
        const state = canvas.skadiState();
        const hand = Array.from({ length: 9 }, (_, i) => (first + i) * 4);
        hand.push(
          ...[19, 55, 91].filter((id) => Math.floor(id / 4 / 9) !== Math.floor(first / 9)),
          108,
          124,
          132
        );
        state.connection = { ...state.connection, presentationEpoch: 1000 + first };
        state.currentRound.hand = hand;
        state.currentRound.handsLengths = [14, 13, 13, 13];
        state.currentRound.drawnTile = { player: 101, tile: 132 };
        state.currentRound.doraIndicators = [19, 55, 91, 124, 132];
        state.currentRound.discards = [Array.from({ length: 18 }, (_, i) => i * 4 + 2), [], [], []];
        state.currentRound.riichiOnTile = [2, -1, -1, -1];
        state.currentRound.melds = [[], [], [], []];
        canvas.skadiApply(state);
      }, start);
      for (const width of [1280, 640]) {
        await page.setViewportSize({ width, height: width === 1280 ? 768 : 480 });
        await page.evaluate(() => (window as any).__skadiSceneTest.whenIdle());
        const tiles = (
          await page.evaluate(() => (window as any).__skadiSceneTest.inspect())
        ).tiles.filter((tile: any) => tile.visible && tile.side === 0 && tile.zone === 'hand');
        expect(tiles).toHaveLength(14);
        for (const tile of tiles) {
          expect(tile.bounds[0]).toBeGreaterThanOrEqual(0);
          expect(tile.bounds[0] + tile.bounds[2]).toBeLessThanOrEqual(1280);
          expect(tile.bounds[1] + tile.bounds[3]).toBeLessThanOrEqual(768);
        }
        await page.screenshot({
          path: test.info().outputPath(`physical-tiles-${start}-${width}.png`),
        });
      }
    }
    expect(errors).toEqual([]);
  });
}
