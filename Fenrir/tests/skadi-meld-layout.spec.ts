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

test('all physical meld layouts fit the rounded tile dimensions for every viewpoint', async ({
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
  const width = 3.6,
    length = (width * 26) / 19,
    thickness = (width * 15) / 19;
  const gap = (width * 0.15) / 19;
  const players = [101, -1, -2, -3];
  const canonical = new Map<number, number[]>();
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
    for (const { seat, meld } of fixtures) {
      const entries = meld.tileIds.map((id) =>
        actual.tiles.find((tile: any) => tile.visible && tile.zone === 'meld' && tile.tileId === id)
      );
      expect(entries.every(Boolean)).toBe(true);
      const from = (players.indexOf(meld.takenFrom ?? players[seat]) + 4 - seat) % 4;
      const called = entries.find(
        (tile) => tile.tileId === ('takenId' in meld ? meld.takenId : -1)
      );
      const upgrade = entries.find(
        (tile) => tile.tileId === ('upgradeTileId' in meld ? meld.upgradeTileId : -1)
      );
      // Rotate canonical world positions back to the owning player's table edge.
      const local = (tile: any) => {
        const [x, y, z] = tile.worldPosition,
          a = (seat * Math.PI) / 2;
        return [Math.cos(a) * x + Math.sin(a) * z, y, -Math.sin(a) * x + Math.cos(a) * z];
      };
      const row = entries
        .filter((tile) => tile !== upgrade)
        .sort((a, b) => local(a)[2] - local(b)[2]);
      const extent = (tile: any) => (tile === called ? length : width);
      for (let i = 0; i < row.length; i++) {
        const tile = row[i],
          [x, y, z] = local(tile);
        expect(y).toBeCloseTo(thickness * 0.4, 5);
        expect(x + (tile === called ? width : length) * 0.4).toBeCloseTo(33.48, 4);
        if (i > 0)
          expect(z - local(row[i - 1])[2]).toBeCloseTo(
            (extent(tile) + extent(row[i - 1])) * 0.4 + gap * 0.8,
            4
          );
        const old = canonical.get(tile.tileId);
        if (old)
          tile.worldMatrix.forEach((value: number, index: number) =>
            expect(value).toBeCloseTo(old[index], 4)
          );
        else canonical.set(tile.tileId, tile.worldMatrix);
      }
      if (called) {
        expect(row.indexOf(called)).toBe(from === 3 ? 0 : from === 2 ? 1 : row.length - 1);
        if (upgrade) {
          expect(local(upgrade)[2]).toBeCloseTo(local(called)[2], 5);
          expect(local(called)[0] - local(upgrade)[0]).toBeCloseTo((width + gap) * 0.8, 5);
        }
      }
    }
  }
  await page.screenshot({ path: test.info().outputPath('physical-melds.png') });
});

test('four open kans fit the table corner from every supplier and viewpoint', async ({
  page,
  request,
}) => {
  const url = new URL('/__scene-tests__', process.env.SKADI_URL).href;
  test.skip(
    !(await (await request.get(url)).text()).includes('/@vite/client'),
    'Development inspection required'
  );
  await page.goto(url);
  await page.waitForFunction(() => (window as any).__skadiSceneTest);
  await page.evaluate(() => (window as any).__skadiSceneTest.whenIdle());
  for (const supplier of [1, 2, 3]) {
    for (const viewer of [0, 1, 2, 3]) {
      await page.evaluate(
        async ({ from, view }) => {
          const path = '/app/testing/sceneInspection.ts';
          const scene = (await import(path)).currentScene(),
            state = scene.state();
          const players = state.currentRound.tableState.players;
          state.connection = { ...state.connection, presentationEpoch: 2000 + from * 10 + view };
          state.playerId = players[view];
          state.currentRound.playerIndex = view;
          state.currentRound.hand = [];
          state.currentRound.handsLengths = [0, 0, 0, 0];
          state.currentRound.drawnTile = null;
          state.currentRound.discards = [[], [], [], []];
          state.currentRound.melds = [
            [24, 36, 48, 60].map((id) => ({
              type: 'daiminkan',
              tileIds: [id, id + 1, id + 2, id + 3],
              takenId: id + 1,
              takenFrom: players[from],
            })),
            [],
            [],
            [],
          ];
          scene.client.update(JSON.stringify(state), performance.now());
          await new Promise<void>((resolve) => {
            requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
          });
        },
        { from: supplier, view: viewer }
      );
      const tiles = (
        await page.evaluate(() => (window as any).__skadiSceneTest.inspect())
      ).tiles.filter((tile: any) => tile.visible && tile.zone === 'meld');
      expect(tiles).toHaveLength(16);
      for (const tile of tiles) {
        expect(tile.bounds[0]).toBeGreaterThanOrEqual(0);
        expect(tile.bounds[1]).toBeGreaterThanOrEqual(0);
        expect(tile.bounds[0] + tile.bounds[2]).toBeLessThanOrEqual(1280);
        expect(tile.bounds[1] + tile.bounds[3]).toBeLessThanOrEqual(768);
      }
    }
    await page.screenshot({
      path: test.info().outputPath(`four-open-kans-supplier-${supplier}.png`),
    });
  }
});
