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
import { clickHud } from './utils/skadi-hud';

for (const scenario of [
  { insertion: false, reduced: false },
  { insertion: true, reduced: false },
  { insertion: false, reduced: true },
]) {
  const { insertion, reduced } = scenario;
  test(`hand sorting ${insertion ? 'raises only the retained drawn tile' : reduced ? 'places tiles immediately with reduced motion' : 'moves tiles together with backward variation'}`, async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await page.emulateMedia({ reducedMotion: reduced ? 'reduce' : 'no-preference' });
    await page.goto(new URL('/__scene-tests__', process.env.SKADI_URL).href);
    await page.waitForFunction(() => !!(window as any).__skadiSceneTest);
    await page.evaluate(() => (window as any).__skadiSceneTest.whenIdle());
    const hand = () =>
      page.evaluate(async () =>
        (await (window as any).__skadiSceneTest.inspect()).tiles.filter(
          (tile: any) => tile.seat === 0 && tile.zone === 'hand'
        )
      );
    const point = (tileId: number) =>
      page.evaluate(
        (id) =>
          (window as any).__skadiSceneTest.pointForTile({ tileId: id, seat: 0, zone: 'hand' }),
        tileId
      );
    const initial = (await hand()).sort((a: any, b: any) => a.position[2] - b.position[2]);
    if (!insertion) {
      for (const [from, to] of [
        [124, 4],
        [8, 80],
      ]) {
        const [start, end] = await Promise.all([point(from), point(to)]);
        await page.mouse.move(start.x, start.y);
        await page.mouse.down();
        await page.mouse.move(end.x, end.y, { steps: 12 });
        await page.mouse.up();
        await page.evaluate(() => (window as any).__skadiSceneTest.whenIdle());
      }
    }
    const before = await hand();
    const drawnBefore = initial.find((tile: any) => tile.tileId === 0).matrix;
    expect(before.find((tile: any) => tile.tileId === 0).matrix).toEqual(drawnBefore);
    const moving = before.filter(
      (tile: any) =>
        Math.abs(
          tile.position[2] - initial.find((t: any) => t.tileId === tile.tileId).position[2]
        ) > 0.01
    ).length;
    const discardPoint = insertion ? await point(80) : undefined;
    await page.clock.install();
    await page.clock.pauseAt(new Date(Date.now() + 1000));
    await page.evaluate(() => {
      const frames: any[] = [];
      (window as any).__sortFrames = frames;
      const sample = async () => {
        const view = await (window as any).__skadiSceneTest.inspect();
        frames.push({
          busy: view.activity.presentation.busy,
          shadowUploads: view.rendering.shadows.uploads,
          tiles: view.tiles.filter((tile: any) => tile.seat === 0 && tile.zone === 'hand'),
        });
        if (frames.length < 100) requestAnimationFrame(sample);
      };
      requestAnimationFrame(sample);
    });
    if (insertion) await page.mouse.click(discardPoint.x, discardPoint.y);
    else await clickHud(page, 'Automatic sorting');
    await page.clock.runFor(insertion ? 750 : 280);
    if (!reduced)
      await page.screenshot({
        path: test
          .info()
          .outputPath(insertion ? 'single-tile-insertion.png' : 'hand-sort-backward.png'),
      });
    await page.clock.runFor(insertion ? 650 : 570);
    const frames = await page.evaluate(() => (window as any).__sortFrames as any[]);
    const samples = insertion ? frames.filter((frame) => frame.tiles.length === 13) : frames;
    expect(samples.length).toBeGreaterThan(20);
    const baseX = initial[0].matrix[12],
      baseY = initial[0].matrix[13];
    expect(
      Math.max(
        ...samples.map(
          (frame) => frame.tiles.filter((tile: any) => tile.matrix[12] < baseX - 0.3).length
        )
      )
    ).toBe(insertion || reduced ? 0 : moving);
    expect(
      Math.max(
        ...samples.map(
          (frame) => frame.tiles.filter((tile: any) => tile.matrix[13] > baseY + 1).length
        )
      )
    ).toBe(insertion ? 1 : 0);
    if (insertion) {
      const lifted = samples.filter((frame) =>
        frame.tiles.some((tile: any) => tile.tileId === 0 && tile.matrix[13] > baseY + 0.001)
      );
      expect(lifted.length).toBeGreaterThan(10);
      for (const frame of lifted) {
        expect(frame.tiles.find((tile: any) => tile.tileId === 0).shadow).toBe(false);
      }
      expect(new Set(lifted.map((frame) => frame.shadowUploads)).size).toBe(1);
    }
    for (const frame of samples) {
      if (!insertion)
        expect(frame.tiles.find((tile: any) => tile.tileId === 0).matrix).toEqual(drawnBefore);
      if (frame.busy) expect(frame.tiles.every((tile: any) => !tile.interactive)).toBe(true);
      for (const tile of frame.tiles) {
        const original = initial.find((t: any) => t.tileId === tile.tileId);
        if (!insertion || tile.tileId !== 0) expect(tile.matrix[13]).toBe(original.matrix[13]);
        if (insertion) expect(tile.matrix[12]).toBe(original.matrix[12]);
        if (!insertion || tile.tileId !== 0) expect(tile.shadow).toBe(original.shadow);
      }
    }
    const final = frames.at(-1).tiles.sort((a: any, b: any) => a.position[2] - b.position[2]);
    const expectedIds = insertion
      ? initial
          .filter((tile: any) => tile.tileId !== 80)
          .map((tile: any) => tile.tileId)
          .sort((a: number, b: number) => a - b)
      : initial.map((tile: any) => tile.tileId);
    expect(final.map((tile: any) => tile.tileId)).toEqual(expectedIds);
    expect(frames.at(-1).busy).toBe(false);
    if (insertion) expect(final.find((tile: any) => tile.tileId === 0).shadow).toBe(true);
    for (const [index, tile] of final.entries()) {
      const original = insertion
        ? initial[index]
        : initial.find((t: any) => t.tileId === tile.tileId);
      tile.matrix.forEach((value: number, axis: number) =>
        expect(value).toBeCloseTo(original.matrix[axis], 4)
      );
    }
    await page.clock.resume();
  });
}
