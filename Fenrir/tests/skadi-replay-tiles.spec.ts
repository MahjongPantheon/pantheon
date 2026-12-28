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
import { readFileSync } from 'node:fs';
import type { ReplayGame } from '../../Common/replay/model';
import { canvasUi, expect } from './utils/skadi-canvas';
import { withScreenshotsOnTestFail } from './utils/screenshots';
import { replayIdle } from './utils/skadi-replay';

withScreenshotsOnTestFail();
test.use({ viewport: { width: 1280, height: 768 } });

for (const assistance of [true, false]) {
  test(`SKADI-108: replay preserves waits and dora settings (${assistance ? 'enabled' : 'disabled'}) and physical tsumogiri`, async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await page.addInitScript(() => localStorage.setItem('skadi.fullDoraHighlight', 'true'));
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    const file = JSON.parse(
      readFileSync(new URL('../../Common/replay/testdata/usual.json', import.meta.url), 'utf8')
    );
    file.log = file.log.slice(0, 1);
    const url = new URL('/replay?url=/__replay-tiles__.json', process.env.SKADI_URL);
    await page.route(new URL('/__replay-tiles__.json', url).href, async (route) => {
      const source = await page.evaluate(
        async ({ path, input, assistance: enabled }) => {
          const { parseTenhou6 } = await import(path);
          const game: ReplayGame = parseTenhou6(input);
          game.doraHighlights = enabled;
          game.waitPopups = enabled;
          game.rounds[0].indicators = [132];
          game.players.forEach(
            (player, seat) => (player.name = ['Alice', 'Bob', 'Carol', 'David'][seat])
          );
          game.rounds[0].hands = [
            [0, 4, 8, 36, 40, 44, 72, 76, 80, 108, 109, 110, 124],
            [1, 37, 41, 45, 73, 77, 81, 112, 113, 114, 116, 117, 118],
            [2, 5, 9, 38, 42, 46, 74, 78, 82, 125, 126, 127, 115],
            [3, 6, 10, 39, 43, 47, 75, 79, 83, 120, 121, 122, 119],
          ];
          game.rounds[0].events = [
            { type: 'draw', seat: 0, tile: 128 },
            { type: 'discard', seat: 0, tile: 128 },
            { type: 'draw', seat: 1, tile: 129 },
            { type: 'discard', seat: 1, tile: 1 },
            { type: 'draw', seat: 2, tile: 130 },
            { type: 'discard', seat: 2, tile: 130 },
          ];
          return { ...input, pantheon: game };
        },
        { path: '/@fs/var/www/html/Common/replay/parse.ts', input: file, assistance }
      );
      await route.fulfill({ contentType: 'application/json', body: JSON.stringify(source) });
    });
    await page.goto(url.href);
    const ui = canvasUi(page);
    const hands = ui.getByRole('button', { name: 'Show all hands', exact: true });
    await expect(hands).toBeEnabled({ timeout: 30_000 });
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            (
              window as unknown as { __skadiReplay: { state(): { cursor: number } } }
            ).__skadiReplay.state().cursor
        )
      )
      .toBe(1);
    await replayIdle(page);
    const concealed = await page.locator('.applicationCanvas').evaluate((element) =>
      (
        element as HTMLCanvasElement & {
          skadiScene(): { tiles: Array<{ side: number; zone: string; fullDora: boolean }> };
        }
      )
        .skadiScene()
        .tiles.filter((tile) => tile.side !== 0 && tile.zone === 'hand')
    );
    expect(concealed.every((tile) => !tile.fullDora)).toBe(true);
    await hands.click();
    const inspect = () =>
      page.evaluate(async (path) => {
        const { inspectTiles } = await import(path);
        const bridge = (
          window as unknown as { __skadiReplay: { whenIdle(): Promise<void>; scene(): unknown } }
        ).__skadiReplay;
        await bridge.whenIdle();
        return inspectTiles(bridge.scene());
      }, '/app/testing/sceneInspection.ts');
    let tiles = await inspect();
    expect(tiles.find((tile: { tileId: number }) => tile.tileId === 124)).toMatchObject({
      dora: assistance,
      fullDora: assistance,
      visible: true,
    });
    for (const [seat, id] of [
      [0, 0],
      [1, 112],
      [2, 125],
      [3, 3],
    ])
      expect(
        tiles.find(
          (tile: { tileId: number; seat: number }) => tile.tileId === id && tile.seat === seat
        )
      ).toMatchObject({ dangerous: assistance, visible: true });
    expect(tiles.find((tile: { tileId: number }) => tile.tileId === 124)).toMatchObject({
      dangerous: false,
    });
    const waits = ui.getByRole('button', { name: 'Highlight waits', exact: true });
    const tsumogiri = ui.getByRole('button', { name: 'Highlight tsumogiri', exact: true });
    const replayState = () =>
      page.evaluate(() =>
        (
          window as unknown as {
            __skadiReplay: {
              state(): {
                cursor: number;
                showWaits: boolean;
                showTsumogiri: boolean;
                frame: { tsumogiri: number[] };
              };
            };
          }
        ).__skadiReplay.state()
      );
    if (assistance) {
      await waits.click();
      expect((await inspect()).filter((tile: { dangerous: boolean }) => tile.dangerous)).toEqual(
        []
      );
      expect(await replayState()).toMatchObject({ cursor: 1, showWaits: false });
      await waits.click();
      expect((await inspect()).some((tile: { dangerous: boolean }) => tile.dangerous)).toBe(true);
    } else await expect(waits).toBeDisabled();
    await page.screenshot({ path: test.info().outputPath('all-hands-waits.png') });
    const next = ui.getByRole('button', { name: 'Next turn', exact: true });
    await next.click();
    tiles = await inspect();
    expect(tiles.find((tile: { tileId: number }) => tile.tileId === 128)).toMatchObject({
      zone: 'discard',
      tsumogiri: true,
      materials: expect.arrayContaining(['tile_tsumogiri']),
    });
    await tsumogiri.click();
    expect(await replayState()).toMatchObject({
      cursor: 3,
      showTsumogiri: false,
      frame: { tsumogiri: [128] },
    });
    expect((await inspect()).find((tile: { tileId: number }) => tile.tileId === 128)).toMatchObject(
      {
        zone: 'discard',
        tsumogiri: false,
        materials: expect.arrayContaining(['tile']),
      }
    );
    await next.click();
    tiles = await inspect();
    expect(tiles.find((tile: { tileId: number }) => tile.tileId === 1)).toMatchObject({
      zone: 'discard',
      tsumogiri: false,
      materials: expect.arrayContaining(['tile']),
    });
    expect(tiles.find((tile: { tileId: number }) => tile.tileId === 0)).toMatchObject({
      dangerous: false,
    });
    await page.screenshot({ path: test.info().outputPath('tsumogiri-and-tedashi.png') });
    await ui.getByRole('button', { name: 'Previous turn', exact: true }).click();
    tiles = await inspect();
    expect(tiles.find((tile: { tileId: number }) => tile.tileId === 0)).toMatchObject({
      dangerous: assistance,
    });
    await ui.getByRole('button', { name: 'View as Bob', exact: true }).click();
    expect(await replayState()).toMatchObject({
      cursor: 3,
      showTsumogiri: false,
      showWaits: assistance,
    });
    await tsumogiri.click();
    expect((await inspect()).find((tile: { tileId: number }) => tile.tileId === 128)).toMatchObject(
      {
        tsumogiri: true,
        materials: expect.arrayContaining(['tile_tsumogiri']),
      }
    );
    tiles = await inspect();
    expect(tiles.find((tile: { tileId: number }) => tile.tileId === 0)).toMatchObject({
      dangerous: assistance,
      seat: 0,
    });
    await hands.click();
    tiles = await inspect();
    expect(tiles.filter((tile: { dangerous: boolean }) => tile.dangerous)).toEqual([]);
    await replayIdle(page);
    expect(errors).toEqual([]);
  });
}
