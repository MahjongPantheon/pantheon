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
import { readFileSync } from 'node:fs';
import type captured from './fixtures/skadi-meld-layout.json';

const layout = JSON.parse(
  readFileSync(new URL('./fixtures/skadi-meld-layout.json', import.meta.url), 'utf8')
) as typeof captured;

test('all physical meld layouts match captured poses for every viewpoint', async ({
  page,
  request,
}) => {
  test.setTimeout(90_000);
  const native = await request.get(new URL('/__scene-tests__', process.env.SKADI_URL).href);
  test.skip(
    !(await native.text()).includes('/@vite/client'),
    'Requires development scene inspection'
  );
  const fixtures = layout.cases;
  const expected = layout.tiles;
  await page.goto(new URL('/__scene-tests__', process.env.SKADI_URL).href);
  await page.waitForFunction(() => (window as any).__skadiSceneTest);
  await page.evaluate(() => (window as any).__skadiSceneTest.whenIdle());
  for (let viewpoint = 0; viewpoint < 4; viewpoint++) {
    await page.evaluate(
      async ({ cases, viewpoint: localSeat }) => {
        const path = '/app/testing/sceneInspection.ts';
        const { currentScene } = await import(path);
        const scene = currentScene();
        const state = scene.state();
        state.connection = { ...state.connection, presentationEpoch: localSeat + 100 };
        state.currentRound.playerIndex = localSeat;
        state.playerId = state.currentRound.tableState.players[localSeat];
        state.currentRound.hand = [];
        state.currentRound.handsLengths = [0, 0, 0, 0];
        state.currentRound.drawnTile = null;
        state.currentRound.discards = [[], [], [], []];
        state.currentRound.melds = [0, 1, 2, 3].map((seat) =>
          cases.filter((entry) => entry.seat === seat).map((entry) => entry.meld)
        );
        scene.client.update(JSON.stringify(state), performance.now());
        await new Promise<void>((resolve) => {
          requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
        });
      },
      { cases: fixtures, viewpoint }
    );
    const actual = await page.evaluate(() => (window as any).__skadiSceneTest.inspect());
    for (const tile of expected) {
      const rendered = actual.tiles.find(
        (candidate: any) =>
          candidate.visible && candidate.zone === 'meld' && candidate.tileId === tile.id
      );
      expect(rendered, `view ${viewpoint}, tile ${tile.id}`).toBeTruthy();
      for (let component = 0; component < 16; component++)
        expect(
          Math.abs(rendered.worldMatrix[component] - tile.matrix[component]),
          `view ${viewpoint}, tile ${tile.id}, component ${component}`
        ).toBeLessThan(0.0001);
    }
  }
});
