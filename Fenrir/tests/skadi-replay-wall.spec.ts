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
import { type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { canvasUi, expect } from './utils/skadi-canvas';
import { withScreenshotsOnTestFail } from './utils/screenshots';
import { replayIdle } from './utils/skadi-replay';

withScreenshotsOnTestFail();

const replay = JSON.parse(
  readFileSync(new URL('../../Common/replay/testdata/usual.json', import.meta.url), 'utf8')
);

async function openReplay(page: Page, completeWall = true) {
  const url = new URL('/replay?url=/__replay-wall__.json', process.env.SKADI_URL);
  await page.route(new URL('/__replay-wall__.json', url).href, async (route) => {
    const fixture = completeWall
      ? await page.evaluate(
          async ({ path, file }) => {
            const { replayWithWall } = await import(path);
            return replayWithWall(file);
          },
          { path: '/app/testing/replayFixture.ts', file: replay }
        )
      : replay;
    await route.fulfill({ body: JSON.stringify(fixture), contentType: 'application/json' });
  });
  await page.goto(url.href);
  await expect(canvasUi(page).getByRole('button', { name: 'Show wall', exact: true })).toBeEnabled({
    timeout: 30_000,
  });
}

const layout = (page: Page) =>
  page.evaluate(async (path) => {
    const { inspectReplayLayout } = await import(path);
    const bridge = (window as unknown as { __skadiReplay: { scene(): unknown } }).__skadiReplay;
    return inspectReplayLayout(bridge.scene());
  }, '/app/testing/sceneInspection.ts');

test('SKADI-074: the enabled wall strip stays empty between rounds without resizing the scene', async ({
  page,
}) => {
  test.setTimeout(90_000);
  await openReplay(page);
  const ui = canvasUi(page);
  await ui.getByRole('button', { name: 'Show wall', exact: true }).click();
  const initial = await layout(page);
  expect(initial.wall.tiles.length).toBeGreaterThan(0);
  const previousScene = await page.evaluate(() => {
    const bridge = (
      window as unknown as {
        __skadiReplay: {
          state(): { game: { rounds: { events: unknown[] }[] } };
          seek(round: number, cursor: number): void;
          scene(): { uid: string };
        };
      }
    ).__skadiReplay;
    const uid = bridge.scene().uid;
    bridge.seek(0, bridge.state().game.rounds[0].events.length);
    return uid;
  });
  await replayIdle(page);
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          (
            window as unknown as { __skadiReplay: { scene(): { uid: string } } }
          ).__skadiReplay.scene().uid
      )
    )
    .toBe(previousScene);
  await ui.getByRole('button', { name: 'Next turn', exact: true }).click();
  await expect.poll(async () => (await layout(page)).wall.tiles.length).toBe(0);
  const results = await layout(page);
  expect(results.wall.shown).toBe(true);
  expect(results.table).toEqual(initial.table);
  await ui.getByRole('button', { name: 'Next round', exact: true }).click();
  await expect.poll(async () => (await layout(page)).wall.tiles.length).toBeGreaterThan(0);
  expect((await layout(page)).table).toEqual(initial.table);
});

for (const completeWall of [true, false]) {
  test(`SKADI-075: dead wall reveals indicators and removes rinshan tiles (${completeWall ? 'Pantheon' : 'external'})`, async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await openReplay(page, completeWall);
    const ui = canvasUi(page);
    expect((await layout(page)).deadWall.doraShown).toBe(true);
    await ui.getByRole('button', { name: 'Show wall', exact: true }).click();
    const initial = (await layout(page)).deadWall;
    expect(initial.shown).toBe(true);
    expect(initial.doraShown).toBe(false);
    expect(initial.tiles).toHaveLength(14);
    expect(new Set(initial.tiles.map((tile: { left: number }) => tile.left)).size).toBe(7);
    expect(new Set(initial.tiles.map((tile: { top: number }) => tile.top)).size).toBe(2);
    expect(initial.tiles.filter((tile: { opened: boolean }) => tile.opened)).toHaveLength(1);
    expect(
      initial.tiles.every((tile: { alpha: number; opened: boolean }) =>
        tile.opened ? tile.alpha === 1 : tile.alpha > 0 && tile.alpha < 1
      )
    ).toBe(true);
    expect(initial.tiles.every((tile: { tile?: number }) => tile.tile !== undefined)).toBe(
      completeWall
    );
    const kan = await page.evaluate(() => {
      const bridge = (
        window as unknown as {
          __skadiReplay: {
            state(): {
              game: {
                rounds: { events: { type: string; replacement?: boolean; tile: number }[] }[];
              };
            };
            seek(round: number, cursor: number): void;
            scene(): { uid: string };
          };
        }
      ).__skadiReplay;
      const rounds = bridge.state().game.rounds;
      const round = rounds.findIndex((entry) =>
        entry.events.some((event) => event.type === 'draw' && event.replacement)
      );
      const cursor = rounds[round].events.findIndex(
        (event) => event.type === 'draw' && event.replacement
      );
      const uid = bridge.scene().uid;
      bridge.seek(round, cursor - 1);
      return { uid, tile: rounds[round].events[cursor].tile };
    });
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            (
              window as unknown as { __skadiReplay: { scene(): { uid: string } } }
            ).__skadiReplay.scene().uid
        )
      )
      .toBe(kan.uid);
    await replayIdle(page);
    const before = await layout(page);
    expect(before.deadWall.tiles).toHaveLength(14);
    expect(before.wall.tiles.some((tile: { tile?: number }) => tile.tile === kan.tile)).toBe(false);
    await ui.getByRole('button', { name: 'Next turn', exact: true }).click();
    await expect.poll(async () => (await layout(page)).deadWall.tiles.length).toBe(13);
    const after = await layout(page);
    expect(after.deadWall.tiles.some((tile: { tile?: number }) => tile.tile === kan.tile)).toBe(
      false
    );
    expect(
      after.deadWall.tiles.filter((tile: { opened: boolean }) => tile.opened).length
    ).toBeGreaterThan(1);
    await expect
      .poll(async () => (await layout(page)).wall.tiles.length)
      .toBe(before.wall.tiles.length - 1);
    await page.screenshot({ path: test.info().outputPath('dead-wall-after-kan.png') });
    await ui.getByRole('button', { name: 'Hide wall', exact: true }).click();
    const hidden = (await layout(page)).deadWall;
    expect(hidden.shown).toBe(false);
    expect(hidden.doraShown).toBe(true);
    await ui.getByRole('button', { name: 'Show wall', exact: true }).click();
    expect((await layout(page)).deadWall.tiles).toHaveLength(13);
  });
}

for (const deviceScaleFactor of [1, 2]) {
  test.describe(`Dead wall clearance at pixel ratio ${deviceScaleFactor}`, () => {
    test.use({ viewport: { width: 960, height: 768 }, deviceScaleFactor });
    test('SKADI-076: dead wall stays clear of hands and melds in all four views', async ({
      page,
    }) => {
      test.setTimeout(120_000);
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));
      await openReplay(page);
      const ui = canvasUi(page);
      await ui.getByRole('button', { name: 'Show wall', exact: true }).click();
      const position = await page.evaluate(() => {
        const bridge = (
          window as unknown as {
            __skadiReplay: {
              state(): {
                game: { players: { name: string }[]; rounds: { events: { type: string }[] }[] };
              };
              scene(): { uid: string };
              seek(round: number, cursor: number): void;
            };
          }
        ).__skadiReplay;
        const game = bridge.state().game;
        const counts = game.rounds.map(
          (round) => round.events.filter((event) => event.type === 'meld').length
        );
        const round = counts.indexOf(Math.max(...counts));
        const uid = bridge.scene().uid;
        bridge.seek(round, game.rounds[round].events.length - 1);
        return { uid, names: game.players.map((player) => player.name) };
      });
      const sceneId = () =>
        page.evaluate(
          () =>
            (
              window as unknown as { __skadiReplay: { scene(): { uid: string } } }
            ).__skadiReplay.scene().uid
        );
      await expect.poll(sceneId, { timeout: 30_000 }).toBe(position.uid);
      await replayIdle(page);
      for (let seat = 0; seat < 4; seat++) {
        if (seat > 0) {
          await ui
            .getByRole('button', { name: `View as ${position.names[seat]}`, exact: true })
            .click();
        }
        await expect
          .poll(
            () =>
              page.evaluate(() => {
                const bridge = (
                  window as unknown as {
                    __skadiReplay: {
                      state(): { seat: number };
                      scene(): { activeCamera: { alpha: number } | null };
                    };
                  }
                ).__skadiReplay;
                return [
                  bridge.state().seat,
                  Math.round(((bridge.scene().activeCamera?.alpha ?? NaN) * 2) / Math.PI),
                ];
              }),
            { timeout: 30_000 }
          )
          .toEqual([seat, seat]);
        const checkClearance = async () => {
          const current = await layout(page);
          const controls = await ui.all();
          const panel = controls.find((control) => control.name === 'replay-dead-wall')!;
          const projected = await page.evaluate(async (path) => {
            const { projectedTileBounds } = await import(path);
            return projectedTileBounds(
              (window as unknown as { __skadiReplay: { scene(): unknown } }).__skadiReplay.scene()
            );
          }, '/app/testing/sceneInspection.ts');
          expect(panel.visible).toBe(true);
          expect(Object.values(panel.bounds).every(Number.isFinite)).toBe(true);
          expect(panel.bounds.x).toBeGreaterThanOrEqual(current.canvas.left);
          expect(panel.bounds.x).toBeLessThan(current.table.left);
          const avatar = controls.find((control) => control.name === 'hud-player-3')!;
          expect(panel.bounds.y + panel.bounds.height).toBeLessThan(avatar.bounds.y);
          const neighbors = projected.filter(
            (tile: { zone: string; seat: number }) =>
              tile.zone === 'meld' || (tile.zone === 'hand' && tile.seat !== seat)
          );
          expect(neighbors.some((tile: { zone: string }) => tile.zone === 'meld')).toBe(true);
          expect(neighbors.some((tile: { zone: string }) => tile.zone === 'hand')).toBe(true);
          for (const tile of neighbors) {
            const gap = Math.max(
              tile.left - panel.bounds.x - panel.bounds.width,
              panel.bounds.x - tile.right,
              tile.top - panel.bounds.y - panel.bounds.height,
              panel.bounds.y - tile.bottom
            );
            expect(gap, `Viewer ${seat}, ${tile.zone} tile ${tile.tileId}`).toBeGreaterThan(4);
          }
        };
        await checkClearance();
        if (seat === 2) {
          await page.setViewportSize({ width: 800, height: 768 });
          await checkClearance();
          await page.screenshot({ path: test.info().outputPath('dead-wall-meld-clearance.png') });
          await page.setViewportSize({ width: 960, height: 768 });
          await layout(page);
        }
      }
      expect(errors).toEqual([]);
    });
  });
}
