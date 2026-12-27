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

type NativeCanvas = HTMLCanvasElement & { skadiState(): any; skadiApply(state: any): void };

test('discard spacing follows physical tile bounds in both models and every viewpoint', async ({
  page,
}, info) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1280, height: 768 });
  await page.goto(new URL('/__scene-tests__', process.env.SKADI_URL).href);
  await page.waitForFunction(() => !!(window as any).__skadiSceneTest);
  await page.evaluate(() => (window as any).__skadiSceneTest.whenIdle());
  const width = 3.6;
  const length = (width * 26) / 19;
  const thickness = (width * 15) / 19;
  for (const model of ['rounded', 'sharp']) {
    for (const sloppy of [true, false]) {
      const canonical = new Map<number, number[]>();
      for (let view = 0; view < 4; view++) {
        await page.evaluate(
          ({ model: tileModel, sloppy: tilted, view: localSeat }) => {
            const canvas = document.querySelector('.applicationCanvas') as NativeCanvas;
            const state = canvas.skadiState();
            state.currentMatchId = 'river-spacing';
            state.deterministicBacks = true;
            state.tileModel = tileModel;
            state.sloppyDiscard = tilted;
            state.connection = {
              ...state.connection,
              presentationEpoch:
                9000 + (tileModel === 'sharp' ? 8 : 0) + (tilted ? 0 : 4) + localSeat,
            };
            state.currentRound.playerIndex = localSeat;
            state.playerId = state.currentRound.tableState.players[localSeat];
            state.currentRound.hand = [];
            state.currentRound.handsLengths = [0, 0, 0, 0];
            state.currentRound.drawnTile = null;
            state.currentRound.discards = Array.from({ length: 4 }, (_, seat) =>
              Array.from({ length: 18 }, (_tile, i) => seat * 30 + i)
            );
            state.currentRound.riichiOnTile = [2, 4, 8, 12];
            state.currentRound.melds = [[], [], [], []];
            canvas.skadiApply(state);
            return new Promise<void>((resolve) => {
              requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
            });
          },
          { model, sloppy, view }
        );
        await expect
          .poll(() =>
            page.evaluate(async () => (await (window as any).__skadiSceneTest.inspect()).tileModel)
          )
          .toBe(model);
        const scene = await page.evaluate(() => (window as any).__skadiSceneTest.inspect());
        expect(scene.tileModel).toBe(model);
        expect(scene.sloppyDiscard).toBe(sloppy);
        const river = scene.tiles.filter((tile: any) => tile.zone === 'discard' && tile.visible);
        expect(river).toHaveLength(72);
        for (let seat = 0; seat < 4; seat++) {
          const tiles = river
            .filter((tile: any) => tile.seat === seat)
            .sort((a: any, b: any) => a.tileId - b.tileId);
          const bounds: Array<{ low: number[]; high: number[] }> = tiles.map((tile: any) => {
            const previous = canonical.get(tile.tileId);
            if (previous)
              expect(
                Math.max(
                  ...tile.worldMatrix.map((v: number, i: number) => Math.abs(v - previous[i]))
                )
              ).toBeLessThan(0.00005);
            else canonical.set(tile.tileId, tile.worldMatrix);
            const m = tile.worldMatrix;
            const points: number[][] = [];
            const angle = (seat * Math.PI) / 2;
            for (const x of [-length / 2, length / 2])
              for (const y of [-thickness / 2, thickness / 2])
                for (const z of [-width / 2, width / 2]) {
                  const wx = m[0] * x + m[4] * y + m[8] * z + m[12];
                  const wy = m[1] * x + m[5] * y + m[9] * z + m[13];
                  const wz = m[2] * x + m[6] * y + m[10] * z + m[14];
                  points.push([
                    Math.cos(angle) * wx + Math.sin(angle) * wz,
                    wy,
                    -Math.sin(angle) * wx + Math.cos(angle) * wz,
                  ]);
                }
            const low = [0, 1, 2].map((axis) => Math.min(...points.map((p) => p[axis])));
            const high = [0, 1, 2].map((axis) => Math.max(...points.map((p) => p[axis])));
            expect(low[1]).toBeCloseTo(0, 4);
            return { low, high };
          });
          for (let row = 0; row < 3; row++) {
            const entries = bounds.slice(row * 6, row * 6 + 6);
            for (let i = 1; i < entries.length; i++) {
              expect(entries[i].low[2] - entries[i - 1].high[2]).toBeCloseTo(
                sloppy ? (width * 0.15) / 19 : 0,
                4
              );
              expect(entries[i].high[0]).toBeCloseTo(entries[0].high[0], 4);
            }
            if (row > 0) {
              const seam =
                Math.min(...entries.map((b) => b.low[0])) - bounds[(row - 1) * 6].high[0];
              expect(seam).toBeGreaterThanOrEqual(-0.0001);
              if (!sloppy) expect(seam).toBeCloseTo(0, 4);
            }
          }
        }
        if (view === 0) {
          for (const viewportWidth of [1280, 640]) {
            await page.setViewportSize({
              width: viewportWidth,
              height: viewportWidth === 1280 ? 768 : 480,
            });
            await page.screenshot({
              path: info.outputPath(`discards-${model}-${sloppy}-${viewportWidth}.png`),
            });
          }
          await page.setViewportSize({ width: 1280, height: 768 });
        }
      }
    }
  }
});
