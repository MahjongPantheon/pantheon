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

test('replays sort every hand at every viewpoint while keeping the drawn tile separate', async ({
  page,
}) => {
  await page.goto(new URL('/__scene-tests__', process.env.SKADI_URL).href);
  await page.waitForFunction(() => (window as any).__skadiSceneTest);
  await page.evaluate(() => (window as any).__skadiSceneTest.whenIdle());
  for (let viewpoint = 0; viewpoint < 4; viewpoint++) {
    const hands = await page.evaluate(async (seat) => {
      const path = '/app/testing/sceneInspection.ts';
      const { currentScene } = await import(path);
      const scene = currentScene();
      const state = scene.state();
      const dealt = Array.from({ length: 4 }, (_, owner) =>
        [8, 0, 12, 4, 10, 2, 6, 9, 1, 11, 3, 7, 5, ...(owner === 1 ? [13] : [])].map(
          (id) => owner * 28 + id
        )
      );
      state.replay = { epoch: 100 + seat, showAll: true, frame: { hands: dealt } };
      state.automation.sortHand = false;
      state.currentRound.playerIndex = seat;
      state.currentRound.hand = dealt[seat];
      state.currentRound.manualOrder = [...dealt[seat]].reverse();
      state.currentRound.handsLengths = dealt.map((hand) => hand.length);
      state.currentRound.drawnTile = { player: state.currentRound.tableState.players[1], tile: 28 };
      state.playerId = state.currentRound.tableState.players[seat];
      scene.client.update(JSON.stringify(state), performance.now());
      await new Promise<void>((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
      });
      return dealt;
    }, viewpoint);
    const tiles = (await page.evaluate(() => (window as any).__skadiSceneTest.inspect())).tiles;
    for (let seat = 0; seat < 4; seat++) {
      const expected = hands[seat].filter((id) => seat !== 1 || id !== 28).sort((a, b) => a - b);
      if (seat === 1) expected.push(28);
      expect(
        tiles
          .filter((tile: any) => tile.seat === seat && tile.zone === 'hand')
          .sort((a: any, b: any) => a.position[2] - b.position[2])
          .map((tile: any) => tile.tileId)
      ).toEqual(expected);
    }
  }
});
