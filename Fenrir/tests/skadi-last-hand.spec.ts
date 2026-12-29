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
import { advanceSkadiTime, pauseSkadiTime } from './utils/skadi-clock';

for (const [lastRound, round, label] of [
  [3, 3, 'East 4'],
  [3, 4, 'South 1 extension'],
  [7, 7, 'South 4'],
  [7, 8, 'West 1'],
  [7, 9, 'West 2'],
  [7, 10, 'West 3'],
  [7, 11, 'West 4'],
] as const) {
  test(`オーラス precedes the deal in ${label} and its dealer repeat`, async ({ page }) => {
    await page.clock.install();
    await page.goto(new URL('/__scene-tests__', process.env.SKADI_URL).href);
    await page.waitForFunction(() => (window as any).__skadiSceneTest);
    await page.evaluate(() => (window as any).__skadiSceneTest.whenIdle());
    await pauseSkadiTime(page);
    await page.locator('.applicationCanvas').evaluate(
      (canvas: any, { last, current }) => {
        const state = canvas.skadiState();
        state.currentRound.lastRound = last;
        state.currentRound.tableState.currentRound = current;
        state.currentRound.tableState.honbaCount = 0;
        state.currentRound.discards = [[], [], [], []];
        state.currentRound.melds = [[], [], [], []];
        state.currentGame.greeting = null;
        state.currentGame.roundConfirmationScreen = null;
        canvas.skadiApply(state);
      },
      { last: lastRound, current: round }
    );
    const announcement = () =>
      page
        .locator('.applicationCanvas')
        .evaluate((canvas: any) =>
          canvas.skadiControls().find((c: any) => c.name === 'hud-last-hand-announcement')
        );
    const hand = () =>
      page.locator('.applicationCanvas').evaluate((canvas: any) =>
        canvas
          .skadiScene()
          .tiles.filter((tile: any) => tile.zone === 'hand')
          .map((tile: any) => tile.matrix)
      );
    await advanceSkadiTime(page, 96);
    expect((await announcement()).label).toBe('オーラス');
    expect((await announcement()).alpha).toBeGreaterThan(0.3);
    expect((await announcement()).alpha).toBeLessThan(0.7);
    const beforeDeal = await hand();
    expect(beforeDeal.length).toBeGreaterThan(0);
    await advanceSkadiTime(page, 608);
    expect((await announcement()).alpha).toBe(1);
    expect(await hand()).toEqual(beforeDeal);
    await page.screenshot({ path: test.info().outputPath('last-hand.png') });
    await advanceSkadiTime(page, 192);
    expect((await announcement()).alpha).toBeGreaterThan(0.3);
    expect((await announcement()).alpha).toBeLessThan(0.7);
    await advanceSkadiTime(page, 160);
    expect(await announcement()).toBeUndefined();
    expect(await hand()).not.toEqual(beforeDeal);
    await advanceSkadiTime(page, 2400);
    await expect
      .poll(() =>
        page
          .locator('.applicationCanvas')
          .evaluate((canvas: any) => canvas.skadiScene().activity.presentation.busy)
      )
      .toBe(false);
    await page.locator('.applicationCanvas').evaluate((canvas: any) => {
      canvas.skadiApply(canvas.skadiState());
    });
    await advanceSkadiTime(page, 96);
    expect(await announcement()).toBeUndefined();
    await page.locator('.applicationCanvas').evaluate((canvas: any) => {
      const state = canvas.skadiState();
      state.currentRound.tableState.honbaCount++;
      canvas.skadiApply(state);
    });
    await advanceSkadiTime(page, 96);
    expect((await announcement()).label).toBe('オーラス');
  });
}
