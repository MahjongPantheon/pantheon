/* This file is part of Pantheon. SPDX-License-Identifier: GPL-3.0-or-later */

import { type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { test } from './utils/addon-test';
import { canvasUi, expect } from './utils/skadi-canvas';
import { replayIdle } from './utils/skadi-replay';
import { withScreenshotsOnTestFail } from './utils/screenshots';

withScreenshotsOnTestFail();
test.use({ viewport: { width: 1280, height: 768 } });

type Tile = {
  tileId: number;
  side: number;
  zone: string;
  visible: boolean;
  bounds: number[];
  hoverOffset: number;
  matched: boolean;
};
type NativeCanvas = HTMLCanvasElement & {
  skadiScene(): { tiles: Tile[] };
  skadiState(): any;
  skadiApply(state: unknown): void;
};

const tileTargets = async (page: Page) =>
  (await canvasUi(page).all()).filter((control) => control.name.startsWith('tile:'));
const feedback = (page: Page) =>
  page.locator('.applicationCanvas').evaluate((element) => {
    void (window as any).__skadiUi.frame();
    const tiles = (element as NativeCanvas).skadiScene().tiles;
    return {
      lifted: tiles.some((tile) => tile.hoverOffset !== 0),
      matched: tiles.some((tile) => tile.matched),
    };
  });
const point = (page: Page, id?: number) =>
  page.locator('.applicationCanvas').evaluate((element, tileId) => {
    const canvas = element as NativeCanvas;
    const hand = canvas
      .skadiScene()
      .tiles.filter((tile) => tile.side === 0 && tile.zone === 'hand' && tile.visible);
    const tile =
      tileId === undefined
        ? hand[Math.floor(hand.length / 2)]
        : hand.find((t) => t.tileId === tileId)!;
    const [x, y, width, height] = tile.bounds;
    const bounds = canvas.getBoundingClientRect();
    return {
      x: bounds.x + ((x + width / 2) * bounds.width) / 1280,
      y: bounds.y + ((y + height / 2) * bounds.height) / 768,
    };
  }, id);

test('replay hands have no tile hover targets while navigation and display controls work', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const replay = readFileSync(
    new URL('../../Common/replay/testdata/usual.json', import.meta.url),
    'utf8'
  );
  await page.route(new URL('/__replay-input__.json', process.env.SKADI_URL).href, (route) =>
    route.fulfill({ contentType: 'application/json', body: replay })
  );
  await page.goto(new URL('/replay?url=/__replay-input__.json', process.env.SKADI_URL).href);
  const ui = canvasUi(page);
  const next = ui.getByRole('button', { name: 'Next turn', exact: true });
  await expect(next).toBeEnabled({ timeout: 30_000 });
  await replayIdle(page);
  expect(await tileTargets(page)).toEqual([]);
  const tile = await point(page);
  await page.mouse.move(tile.x, tile.y);
  await expect(page.locator('.applicationCanvas')).toHaveCSS('cursor', 'default');
  expect(await feedback(page)).toEqual({ lifted: false, matched: false });
  // Clicking the hand still uses the normal click-anywhere replay navigation.
  await page.mouse.click(tile.x, tile.y);
  await expect
    .poll(() => page.evaluate(() => (window as any).__skadiReplay.state().cursor))
    .toBe(3);
  const bounds = await next.boundingBox();
  await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
  await expect(ui.getByRole('tooltip', { name: 'Next turn', exact: true })).toBeVisible();
  await next.click();
  await expect
    .poll(() => page.evaluate(() => (window as any).__skadiReplay.state().cursor))
    .toBe(5);
  await ui.getByRole('button', { name: 'Show wall', exact: true }).click();
  await ui.getByRole('button', { name: 'Show all hands', exact: true }).click();
  await replayIdle(page);
  expect(await tileTargets(page)).toEqual([]);
  const shifted = await point(page);
  await page.mouse.move(shifted.x, shifted.y);
  expect(await feedback(page)).toEqual({ lifted: false, matched: false });
});

test('entering replay clears a lifted tile; live and spectator hover remain available', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(new URL('/__scene-tests__', process.env.SKADI_URL).href);
  await page.waitForFunction(() => !!window.__skadiSceneTest);
  await page.evaluate(() => window.__skadiSceneTest.previewTileMatches());
  await page.evaluate(() => window.__skadiSceneTest.whenIdle());
  const canvas = page.locator('.applicationCanvas');
  const snapshot = await canvas.evaluate((element) => (element as NativeCanvas).skadiState());
  const replayState = {
    epoch: 500,
    phase: 'table',
    round: 0,
    cursor: 1,
    frame: {
      hands: snapshot.currentRound.tableState.players.map((player: number) =>
        player === snapshot.playerId ? snapshot.currentRound.hand : []
      ),
    },
  };
  const move = async () => {
    const tile = await point(page, 4);
    await page.mouse.move(tile.x, tile.y);
  };
  await move();
  await expect.poll(() => feedback(page)).toEqual({ lifted: true, matched: true });
  await canvas.evaluate(
    (element, { state, replay }) =>
      (element as NativeCanvas).skadiApply({
        ...state,
        replay,
      }),
    { state: snapshot, replay: replayState }
  );
  await expect.poll(() => tileTargets(page)).toEqual([]);
  expect(await feedback(page)).toEqual({ lifted: false, matched: false });
  await move();
  expect(await feedback(page)).toEqual({ lifted: false, matched: false });

  for (const watching of [true, false]) {
    await page.mouse.move(10, 300);
    await canvas.evaluate(
      (element, { state, replay, watch }) =>
        (element as NativeCanvas).skadiApply({
          ...state,
          replay: watch ? { ...replay, epoch: 501, watching: true } : null,
        }),
      { state: snapshot, replay: replayState, watch: watching }
    );
    await expect.poll(async () => (await tileTargets(page)).length).toBeGreaterThan(0);
    await move();
    await expect.poll(() => feedback(page)).toEqual({ lifted: true, matched: true });
  }
});
