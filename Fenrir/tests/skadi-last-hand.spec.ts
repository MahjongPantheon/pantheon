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

for (const lastRound of [3, 7]) {
  test(`オーラス precedes the deal in final scheduled hand ${lastRound}`, async ({ page }) => {
    await page.goto(new URL('/__scene-tests__', process.env.SKADI_URL).href);
    await page.waitForFunction(() => (window as any).__skadiSceneTest);
    await page.evaluate(() => (window as any).__skadiSceneTest.whenIdle());
    await page.clock.install();
    await page.clock.pauseAt(new Date(Date.now() + 1000));
    await page.evaluate(async (last) => {
      const path = '/app/testing/sceneInspection.ts';
      const { currentScene } = await import(path);
      const scene = currentScene();
      const state = scene.state();
      state.currentRound.lastRound = last;
      state.currentRound.tableState.currentRound = last;
      state.currentRound.tableState.honbaCount = 0;
      state.currentRound.discards = [[], [], [], []];
      state.currentRound.melds = [[], [], [], []];
      state.currentGame.greeting = null;
      state.currentGame.roundConfirmationScreen = null;
      scene.client.update(JSON.stringify(state), performance.now());
    }, lastRound);
    const announcement = () =>
      page
        .locator('.applicationCanvas')
        .evaluate((canvas: any) =>
          canvas.skadiControls().find((c: any) => c.name === 'hud-last-hand-announcement')
        );
    const hand = () =>
      page.evaluate(async () => {
        const path = '/app/testing/sceneInspection.ts';
        const { currentScene } = await import(path);
        return JSON.parse(currentScene().client.scene_inspect())
          .tiles.filter((tile: any) => tile.zone === 'hand')
          .map((tile: any) => tile.matrix);
      });
    await page.clock.runFor(96);
    expect((await announcement()).label).toBe('オーラス');
    expect((await announcement()).alpha).toBeGreaterThan(0.3);
    expect((await announcement()).alpha).toBeLessThan(0.7);
    const beforeDeal = await hand();
    expect(beforeDeal.length).toBeGreaterThan(0);
    await page.clock.runFor(608);
    expect((await announcement()).alpha).toBe(1);
    expect(await hand()).toEqual(beforeDeal);
    await page.screenshot({ path: test.info().outputPath('last-hand.png') });
    await page.clock.runFor(192);
    expect((await announcement()).alpha).toBeGreaterThan(0.3);
    expect((await announcement()).alpha).toBeLessThan(0.7);
    await page.clock.runFor(160);
    expect(await announcement()).toBeUndefined();
    expect(await hand()).not.toEqual(beforeDeal);
    await page.clock.runFor(2400);
    await page.evaluate(async () => {
      const path = '/app/testing/sceneInspection.ts';
      const { currentScene } = await import(path);
      const scene = currentScene();
      scene.client.update(JSON.stringify(scene.state()), performance.now());
    });
    await page.clock.runFor(96);
    expect(await announcement()).toBeUndefined();
  });
}
