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
import { skadiSceneInspectionModule } from './utils/skadi-hud';

test.use({ hasTouch: true });

for (const input of ['mouse', 'touch']) {
  test(`repeated ${input} hand reorders preserve physical tile picking`, async ({
    page,
    context,
  }) => {
    await page.goto(new URL('/__scene-tests__', process.env.SKADI_URL).href);
    await page.waitForFunction(() => (window as any).__skadiSceneTest);
    await page.evaluate(() => (window as any).__skadiSceneTest.whenIdle());
    const inspect = () => page.evaluate(() => (window as any).__skadiSceneTest.inspect());
    const hand = (state: any) =>
      state.tiles
        .filter((tile: any) => tile.visible && tile.seat === 0 && tile.zone === 'hand')
        .sort((a: any, b: any) => a.position[2] - b.position[2]);
    const point = (tileId: number) =>
      page.evaluate(
        (id) =>
          (window as any).__skadiSceneTest.pointForTile({ tileId: id, seat: 0, zone: 'hand' }),
        tileId
      );
    const session = await context.newCDPSession(page);
    let expected = hand(await inspect()).map((tile: any) => tile.tileId);
    try {
      for (const [fromIndex, toIndex] of [
        [13, 4],
        [1, 8],
        [9, 2],
      ]) {
        const id = expected[fromIndex];
        const from = await point(id);
        const to = await point(expected[toIndex]);
        if (input === 'mouse') {
          await page.mouse.move(from.x, from.y);
          await page.mouse.down();
          await page.mouse.move(to.x, to.y, { steps: 10 });
          await page.mouse.up();
        } else {
          await session.send('Input.dispatchTouchEvent', {
            type: 'touchStart',
            touchPoints: [from],
          });
          await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [to] });
          await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        }
        expected = expected.filter((tile: number) => tile !== id);
        expected.splice(toIndex, 0, id);
        await page.evaluate(() => (window as any).__skadiSceneTest.whenIdle());
        expect(hand(await inspect()).map((tile: any) => tile.tileId)).toEqual(expected);
        await page.mouse.move(0, 0);
        const hoverId = expected[6];
        const hover = await point(hoverId);
        await page.mouse.move(hover.x, hover.y);
        await page.evaluate(() => (window as any).__skadiSceneTest.whenIdle());
        expect(
          hand(await inspect())
            .filter((tile: any) => tile.hoverOffset !== 0)
            .map((tile: any) => tile.tileId)
        ).toEqual([hoverId]);
      }
      const id = expected[3];
      const target = await point(id);
      await page.mouse.click(target.x, target.y);
      await page.evaluate(() => (window as any).__skadiSceneTest.whenIdle());
      expect((await inspect()).actions).toEqual([{ type: 'discard', tile: id, riichi: false }]);
    } finally {
      await session.detach();
    }
  });
}

for (const input of ['mouse', 'touch']) {
  test(`${input} hand drops place tiles immediately without another slide`, async ({
    page,
    context,
  }) => {
    await page.goto(new URL('/__scene-tests__', process.env.SKADI_URL).href);
    await page.waitForFunction(() => (window as any).__skadiSceneTest);
    await page.evaluate(() => (window as any).__skadiSceneTest.whenIdle());
    const hand = () =>
      page.evaluate(async () => {
        const state = await (window as any).__skadiSceneTest.inspect();
        return state.tiles
          .filter((tile: any) => tile.visible && tile.seat === 0 && tile.zone === 'hand')
          .sort((a: any, b: any) => a.position[2] - b.position[2]);
      });
    const point = (tileId: number) =>
      page.evaluate(
        (id) =>
          (window as any).__skadiSceneTest.pointForTile(
            { tileId: id, seat: 0, zone: 'hand' },
            false
          ),
        tileId
      );
    await page.clock.install();
    await page.clock.pauseAt(new Date(Date.now() + 1000));
    const session = await context.newCDPSession(page);
    let order = (await hand()).map((tile: any) => tile.tileId);
    try {
      // Cover disabling automatic sorting, then moving again in manual order.
      for (const [fromIndex, toIndex] of [
        [13, 4],
        [1, 8],
      ]) {
        const id = order[fromIndex];
        const from = await point(id);
        const to = await point(order[toIndex]);
        if (input === 'mouse') {
          await page.mouse.move(from.x, from.y);
          await page.mouse.down();
          await page.mouse.move(to.x, to.y, { steps: 10 });
        } else {
          await session.send('Input.dispatchTouchEvent', {
            type: 'touchStart',
            touchPoints: [from],
          });
          await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [to] });
        }
        await page.clock.runFor(192);
        const preview = await hand();
        if (input === 'mouse') await page.mouse.up();
        else await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        order = order.filter((tile: number) => tile !== id);
        order.splice(toIndex, 0, id);
        await page.clock.runFor(32);
        const placed = await hand();
        expect(placed.map((tile: any) => tile.tileId)).toEqual(order);
        for (const tile of placed.filter((candidate: any) => candidate.tileId !== id)) {
          const beforeRelease = preview.find((shown: any) => shown.tileId === tile.tileId).matrix;
          for (let axis = 0; axis < 16; axis++)
            expect(tile.matrix[axis]).toBeCloseTo(beforeRelease[axis], 4);
        }
        await page.clock.runFor(400);
        expect((await hand()).map((tile: any) => tile.matrix)).toEqual(
          placed.map((tile: any) => tile.matrix)
        );
      }
    } finally {
      await session.detach();
      await page.clock.resume();
    }
  });
}

test('the cropped replay hand stays visible without tile hover or discard targets', async ({
  page,
}) => {
  await page.setViewportSize({ width: 960, height: 720 });
  await page.goto(new URL('/__scene-tests__', process.env.SKADI_URL).href);
  await page.waitForFunction(() => (window as any).__skadiSceneTest);
  await page.evaluate(() => (window as any).__skadiSceneTest.whenIdle());
  const inspection = await skadiSceneInspectionModule(page);
  await page.evaluate(async (path) => {
    const { currentScene } = await import(path);
    const scene = currentScene();
    const state = scene.state();
    const hand = state.currentRound.hand;
    const rest = Array.from({ length: 136 }, (_, id) => id).filter((id) => !hand.includes(id));
    state.replay = {
      epoch: 100,
      wallOpen: true,
      roundsOpen: false,
      frame: { hands: [hand, rest.slice(0, 13), rest.slice(13, 26), rest.slice(26, 39)] },
    };
    scene.client.update(JSON.stringify(state), performance.now());
    await new Promise<void>((resolve) => {
      requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
    });
  }, inspection);
  const pairs = await page.evaluate(async (path) => {
    const { currentScene } = await import(path);
    const scene = currentScene();
    const hits = JSON.parse(scene.client.inspect());
    return JSON.parse(scene.client.scene_inspect())
      .tiles.filter((tile: any) => tile.side === 0 && tile.zone === 'hand')
      .map((tile: any) => ({
        id: tile.tileId,
        tile: tile.bounds,
        hit: hits.find((hit: any) => hit.name === 'tile:' + tile.tileId)?.rect,
      }));
  }, inspection);
  expect(pairs).toHaveLength(14);
  for (const pair of pairs) {
    expect(pair.tile.every(Number.isFinite)).toBe(true);
    expect(pair.hit).toBeUndefined();
  }
  const point = await page.evaluate(
    (tileId) => (window as any).__skadiSceneTest.pointForTile({ tileId, seat: 0, zone: 'hand' }),
    pairs[6].id
  );
  await page.mouse.move(point.x, point.y);
  await page.mouse.click(point.x, point.y);
  await page.evaluate(() => (window as any).__skadiSceneTest.whenIdle());
  const after = await page.evaluate(() => (window as any).__skadiSceneTest.inspect());
  const hand = after.tiles.filter((tile: any) => tile.seat === 0 && tile.zone === 'hand');
  expect(hand).toHaveLength(14);
  expect(hand.every((tile: any) => tile.visible)).toBe(true);
  expect(hand.every((tile: any) => tile.hoverOffset === 0)).toBe(true);
  expect(after.actions).toEqual([]);
});

test('another player declaration cannot cancel a hand reorder or replay its old order', async ({
  page,
}) => {
  await page.goto(new URL('/__scene-tests__', process.env.SKADI_URL).href);
  await page.waitForFunction(() => (window as any).__skadiSceneTest);
  await page.evaluate(() => (window as any).__skadiSceneTest.whenIdle());
  const before = await page.evaluate(() => (window as any).__skadiSceneTest.inspect());
  const order = before.tiles
    .filter((tile: any) => tile.seat === 0 && tile.zone === 'hand')
    .sort((a: any, b: any) => a.position[2] - b.position[2])
    .map((tile: any) => tile.tileId);
  const [from, to] = await page.evaluate(() =>
    Promise.all(
      [4, 40].map((tileId) =>
        (window as any).__skadiSceneTest.pointForTile({ tileId, seat: 0, zone: 'hand' })
      )
    )
  );
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 10 });
  await page.evaluate(() =>
    (window as any).__skadiSceneTest.declareMeld(1, {
      type: 'ankan',
      tileIds: [100, 101, 102, 103],
    })
  );
  await page.mouse.up();
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
      })
  );
  const during = await page.evaluate(() => (window as any).__skadiSceneTest.inspect());
  // Committing our order must not present the opponent's meld before its cut-in ends.
  expect(during.tiles.filter((tile: any) => tile.visible && tile.zone === 'meld')).toHaveLength(0);
  await page.evaluate(() => (window as any).__skadiSceneTest.whenIdle());
  const after = await page.evaluate(() => (window as any).__skadiSceneTest.inspect());
  const expected = order.filter((id: number) => id !== 4);
  expected.splice(order.indexOf(40), 0, 4);
  expect(
    after.tiles
      .filter((tile: any) => tile.seat === 0 && tile.zone === 'hand')
      .sort((a: any, b: any) => a.position[2] - b.position[2])
      .map((tile: any) => tile.tileId)
  ).toEqual(expected);
  expect(after.actions).toEqual([]);
});
