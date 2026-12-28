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
import { canvasUi, expect } from './utils/skadi-canvas';
import { readFileSync } from 'node:fs';
import { withScreenshotsOnTestFail } from './utils/screenshots';
import { replayIdle } from './utils/skadi-replay';

withScreenshotsOnTestFail();

const replay = JSON.parse(
  readFileSync(new URL('../../Common/replay/testdata/usual.json', import.meta.url), 'utf8')
);

test('a failed replay download leaves loading and can be retried', async ({ page }) => {
  let unavailable = true;
  await page.route(new URL('/__replay-retry__.json', process.env.SKADI_URL).href, (route) =>
    unavailable
      ? route.fulfill({ status: 404 })
      : route.fulfill({ contentType: 'application/json', body: JSON.stringify(replay) })
  );
  await page.goto(new URL('/replay?url=/__replay-retry__.json', process.env.SKADI_URL).href);
  const ui = canvasUi(page);
  const message = ui.getByText('Unable to load replay. Check the URL and cross-origin access.', {
    exact: true,
  });
  await expect(message).toBeVisible();
  await expect(ui.getByRole('progressbar')).toBeHidden();
  await expect(ui.getByRole('button', { name: 'Back', exact: true })).toBeVisible();
  unavailable = false;
  await ui.getByRole('button', { name: 'Retry', exact: true }).click();
  await expect(ui.getByRole('button', { name: 'Next turn', exact: true })).toBeEnabled({
    timeout: 30_000,
  });
  await expect(message).toBeHidden();
});

test('Watch mode expands the hands popup without exposing replay actions', async ({
  page,
  request,
}) => {
  const app = await request.get(process.env.SKADI_URL!);
  test.skip(!(await app.text()).includes('/@vite/client'), 'Uses the development Watch preview');
  await page.goto(
    new URL('/screen-preview?embedded=1&screen=watch-table', process.env.SKADI_URL).href
  );
  await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true', {
    timeout: 30_000,
  });
  const ui = canvasUi(page);
  const hands = ui.getByRole('button', { name: 'Show all hands', exact: true });
  await expect(ui.getByRole('button', { name: 'Tenhou6 JSON', exact: true })).toHaveCount(0);
  const expand = ui.getByRole('button', { name: 'Expand watch controls', exact: true });
  await expect
    .poll(async () => (await ui.all()).find((control) => control.name === 'hands-icon')?.visible)
    .toBe(true);
  await expect(ui.getByRole('button', { name: 'Show wall', exact: true })).toHaveCount(0);
  const compact = await hands.boundingBox();
  await expand.click();
  await expect
    .poll(async () => (await hands.boundingBox()).width)
    .toBe(Math.round((compact.width * 312) / 64));
  await expect(hands.getByText('Show all hands', { exact: true })).toBeVisible();
  await page.screenshot({ path: test.info().outputPath('watch-expanded.png') });
  const pressed = await hands.getAttribute('aria-pressed');
  await hands.click();
  await expect(hands).toHaveAttribute('aria-pressed', pressed === 'true' ? 'false' : 'true');
  await ui.getByRole('button', { name: 'Collapse watch controls', exact: true }).click();
  await expect.poll(async () => (await hands.boundingBox()).width).toBe(compact.width);
});

test('SKADI-090: replay keeps one loading screen through downloading and table preparation', async ({
  page,
  request,
}) => {
  test.setTimeout(60_000);
  const inspection = await request.get(
    new URL('/app/testing/clickRippleInspection.ts', process.env.SKADI_URL).href
  );
  const engineModule = (await inspection.text()).match(/from ["']([^"']+)["']/)?.[1] ?? '';
  test.skip(!engineModule, 'Requires development GUI inspection');
  await page.setViewportSize({ width: 1280, height: 768 });
  await page.addInitScript(() => {
    localStorage.setItem(
      'skadi.shopSelection',
      JSON.stringify({ personId: 1, ids: ['background:above-the-cloudline'] })
    );
    // Hold the real table's font readiness after the file and bundled assets arrive.
    const table = new Promise<void>((resolve) => {
      Object.assign(window, { releaseReplayTableFont: resolve });
    });
    const loadFont = document.fonts.load.bind(document.fonts);
    document.fonts.load = async (font, text) => {
      const fonts = await loadFont(font, text);
      if (font === '55px "Alice Regular"') {
        Object.assign(window, { replayTableFontRequested: true });
        await table;
      }
      return fonts;
    };
  });
  const artwork = () =>
    page.evaluate(async (path) => {
      const { EngineStore } = await import(path);
      const owner = EngineStore.LastCreatedScene.getEngine().scenes.find(
        (scene: { getCameraByName(name: string): unknown }) =>
          scene.getCameraByName('replay-loading-camera')
      );
      const texture = owner.textures.find(
        (entry: { name: string }) => entry.name === 'skadi_loading'
      );
      return {
        source: texture.getControlByName('loading-background').source as string,
        fontSize: texture.getControlByName('status-loading-title').fontSizeInPixels as number,
        alignment: texture.getControlByName('status-loading-title')
          .textHorizontalAlignment as number,
      };
    }, engineModule);
  let release!: () => void;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  const url = new URL('/replay?url=/__replay-loading__.json', process.env.SKADI_URL);
  await page.route(new URL('/__replay-loading__.json', url).href, async (route) => {
    await pending;
    await route.fulfill({ body: JSON.stringify(replay), contentType: 'application/json' });
  });
  try {
    await page.goto(url.href);
    const ui = canvasUi(page);
    const loading = ui.getByText('Loading replay…', { exact: true });
    await expect(loading).toBeVisible();
    await expect(page.locator('#skadi-bootstrap')).toHaveCount(0);
    await expect.poll(async () => (await artwork()).source).toBeFalsy();
    const controls = (await ui.all()).filter((control) => control.visible);
    expect(controls.some((control) => control.name === 'loading-background')).toBe(false);
    expect(controls.some((control) => control.name === 'loading-shade')).toBe(true);
    expect(controls.find((control) => control.name === 'loading-logo')!.bounds).toMatchObject({
      x: 24,
      y: 24,
      width: 98,
      height: 112,
    });
    await expect(ui.getByRole('progressbar')).toHaveCount(1);
    const initialProgress = await ui.getByRole('progressbar').snapshot();
    const bounds = await loading.boundingBox();
    const track = controls.find((control) => control.name === 'loading-progress-track')!.bounds;
    expect(bounds.x + bounds.width).toBeCloseTo(track.x + track.width, 0);
    expect(bounds.y + bounds.height).toBeLessThan(track.y);
    expect(1280 - track.x - track.width).toBeCloseTo(20, 0);
    expect(768 - track.y - track.height).toBeCloseTo(20, 0);
    expect(await artwork()).toMatchObject({ fontSize: 18, alignment: 1 });
    const exit = ui.getByRole('button', { name: 'Exit replay', exact: true });
    await expect(exit).toBeVisible();
    expect(await exit.boundingBox()).toMatchObject({ x: 1190, y: 14, width: 72, height: 72 });
    await page.screenshot({ path: test.info().outputPath('replay-loading.png') });
    release();
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            (window as unknown as { replayTableFontRequested?: boolean }).replayTableFontRequested
        )
      )
      .toBe(true);
    await expect(loading).toBeVisible();
    await expect(ui.getByRole('progressbar')).toHaveCount(1);
    expect((await ui.getByRole('progressbar').snapshot()).id).toBe(initialProgress.id);
    expect((await ui.getByRole('progressbar').snapshot()).label).not.toContain('100%');
    expect(
      (await ui.all()).some((control) => control.name === 'loading-background' && control.visible)
    ).toBe(false);
    await expect(ui.getByRole('button', { name: 'Show wall', exact: true })).toBeHidden();
    await page.screenshot({ path: test.info().outputPath('replay-table-preparation.png') });
    await page.evaluate(() =>
      (window as unknown as { releaseReplayTableFont(): void }).releaseReplayTableFont()
    );
    await expect(ui.getByRole('button', { name: 'Show wall', exact: true })).toBeVisible({
      timeout: 30_000,
    });
    await expect(loading).toBeHidden();
    await expect(ui.getByRole('progressbar')).toBeHidden();
    await expect(ui.getByRole('button', { name: 'Show wall', exact: true })).toBeEnabled({
      timeout: 30_000,
    });
  } finally {
    release();
    await page.evaluate(() =>
      (window as unknown as { releaseReplayTableFont?: () => void }).releaseReplayTableFont?.()
    );
  }
});
replay.name = [
  'Replay player one',
  'A player with a much longer name',
  'Player three',
  'Player four',
];

for (const deviceScaleFactor of [1, 2]) {
  test.describe(`Replay layout at pixel ratio ${deviceScaleFactor}`, () => {
    test.setTimeout(120_000);
    test.use({
      viewport: { width: deviceScaleFactor === 1 ? 1280 : 960, height: 768 },
      deviceScaleFactor,
    });
    test('SKADI-072: wall stays above the table and hiding it restores the scene', async ({
      page,
      request,
    }) => {
      const url = new URL('/replay?url=/__replay-layout__.json', process.env.SKADI_URL);
      const response = await request.get(url.href);
      test.skip(
        !(await response.text()).includes('/@vite/client'),
        'Requires development scene inspection'
      );
      await page.route(new URL('/__replay-layout__.json', url).href, async (route) => {
        const fixture = await page.evaluate(
          async ({ path, file }) => {
            const { replayWithWall } = await import(path);
            return replayWithWall(file);
          },
          { path: '/app/testing/replayFixture.ts', file: replay }
        );
        await route.fulfill({ body: JSON.stringify(fixture), contentType: 'application/json' });
      });
      await page.goto(url.href);
      const ui = canvasUi(page);
      const readBounds = async (control: ReturnType<typeof ui.getByRole>) => {
        let measured = { x: 0, y: 0, width: 0, height: 0 };
        await expect
          .poll(async () => {
            measured = (await control.boundingBox()) ?? measured;
            return (
              Object.values(measured).every(Number.isFinite) &&
              measured.width > 0 &&
              measured.height > 0
            );
          })
          .toBe(true);
        return measured;
      };
      const screenshot = async (name: string) => {
        if (deviceScaleFactor === 1) await page.screenshot({ path: test.info().outputPath(name) });
      };
      const wall = ui.getByRole('button', { name: 'Show wall', exact: true });
      await expect(wall).toBeEnabled({ timeout: 30_000 });
      const sceneId = () =>
        page.evaluate(
          () =>
            (
              window as unknown as {
                __skadiReplay: { scene(): { uid: string } };
              }
            ).__skadiReplay.scene().uid
        );
      const restoreScene = async (action: () => Promise<void>) => {
        const previousScene = await sceneId();
        await action();
        await replayIdle(page);
        await expect.poll(sceneId, { timeout: 30_000 }).toBe(previousScene);
        await expect.poll(async () => Number.isFinite((await wall.boundingBox()).x)).toBe(true);
      };
      const hands = ui.getByRole('button', { name: 'Show all hands', exact: true });
      await expect
        .poll(
          async () => (await ui.all()).find((control) => control.name === 'hands-icon')?.visible
        )
        .toBe(true);
      await expect
        .poll(async () => (await ui.all()).find((control) => control.name === 'wall-icon')?.visible)
        .toBe(true);
      const handsBounds = await readBounds(hands);
      const wallBounds = await readBounds(wall);
      expect(handsBounds.x).toBe(wallBounds.x);
      expect(handsBounds.x).toBe((await page.locator('.applicationCanvas').boundingBox())!.x);
      expect(Math.abs(wallBounds.y - handsBounds.y - handsBounds.height)).toBeLessThanOrEqual(1);
      const expand = ui.getByRole('button', { name: 'Expand replay controls', exact: true });
      expect(
        (await ui.all()).find((control) => control.name === 'replay-expand-icon')?.visible
      ).toBe(true);
      await expand.click();
      await expect(hands.getByText('Show all hands', { exact: true })).toBeVisible();
      await expect(wall.getByText('Show wall', { exact: true })).toBeVisible();
      await expect
        .poll(async () => (await hands.boundingBox()).width)
        .toBeCloseTo((handsBounds.width * 312) / 64, 0);
      await screenshot('expanded-replay-controls.png');
      await ui.getByRole('button', { name: 'Collapse replay controls', exact: true }).click();
      await expect
        .poll(
          async () => (await ui.all()).find((control) => control.name === 'hands-icon')?.visible
        )
        .toBe(true);
      await expect.poll(async () => (await hands.boundingBox()).width).toBe(handsBounds.width);
      await restoreScene(() => hands.click());
      const settings = ui.getByRole('button', { name: 'Settings', exact: true });
      const exit = ui.getByRole('button', { name: 'Exit replay', exact: true });
      const initialControls = await ui.all();
      for (const name of ['game-settings-icon', 'replay-exit-icon']) {
        expect(initialControls.find((control) => control.name === name)?.visible).toBe(true);
      }
      for (const name of ['game-settings-label', 'replay-exit-label', 'replay-position']) {
        expect(initialControls.some((control) => control.name === name && control.visible)).toBe(
          false
        );
      }
      const settingsBounds = await readBounds(settings);
      const exitBounds = await readBounds(exit);
      expect(settingsBounds.width).toBe(settingsBounds.height);
      expect(settingsBounds.y).toBe(exitBounds.y);
      expect(exitBounds.width).toBe(settingsBounds.width);
      const roundsBounds = await readBounds(
        ui.getByRole('button', { name: 'Played rounds', exact: true })
      );
      const exportBounds = await readBounds(
        ui.getByRole('button', { name: 'Tenhou6 JSON', exact: true })
      );
      expect(roundsBounds.width).toBe(settingsBounds.width);
      expect(exportBounds.width).toBe(settingsBounds.width);
      expect(exportBounds.x).toBe(settingsBounds.x);
      expect(roundsBounds.x).toBe(exitBounds.x);
      expect(exportBounds.y).toBe(roundsBounds.y);
      const columnGap = exitBounds.x - settingsBounds.x - settingsBounds.width;
      expect(roundsBounds.y - exitBounds.y - exitBounds.height).toBeCloseTo(columnGap, 2);
      for (const name of ['game-settings-icon', 'replay-exit-icon', 'replay-rounds-icon']) {
        const bounds = initialControls.find((control) => control.name === name)!.bounds;
        expect(bounds.width).toBeCloseTo(bounds.height, 2);
        expect(bounds.width).toBeCloseTo((settingsBounds.width * 30) / 72, 1);
      }
      await settings.click();
      await expect(ui.getByText('Game settings', { exact: true })).toBeVisible();
      await ui.getByRole('button', { name: 'Close settings', exact: true }).click();
      expect(
        await page.evaluate(
          () =>
            (
              window as unknown as {
                __skadiReplay: { state(): { cursor: number } };
              }
            ).__skadiReplay.state().cursor
        )
      ).toBe(1);
      await expect(ui.getByRole('button', { name: 'Show all hands', pressed: true })).toBeVisible();
      await restoreScene(() => hands.click());
      const checkPlayerButtons = async () => {
        const controls = await ui.all();
        for (let index = 0; index < 4; index++) {
          const plate = controls.find(
            (control) => control.name === `hud-player-nameplate-${index}`
          )!;
          const button = controls.find((control) => control.name === `replay-view-${index}`)!;
          const icon = controls.find((control) => control.name === `replay-view-${index}-icon`)!;
          expect(button.visible).toBe(true);
          expect(button.pressed).toBe(index === 0);
          expect(button.bounds.x).toBeLessThanOrEqual(plate.bounds.x);
          expect(button.bounds.y).toBeLessThan(plate.bounds.y);
          expect(button.bounds.x + button.bounds.width).toBeGreaterThanOrEqual(
            plate.bounds.x + plate.bounds.width
          );
          expect(button.bounds.y + button.bounds.height).toBeGreaterThanOrEqual(
            plate.bounds.y + plate.bounds.height
          );
          expect(button.bounds.x + button.bounds.width).toBeLessThan(page.viewportSize()!.width);
          expect(icon.visible).toBe(index !== 0);
          expect(controls.some((control) => control.name === `replay-view-${index}-label`)).toBe(
            false
          );
        }
      };
      const layout = () =>
        page.evaluate(async (path) => {
          const { inspectReplayLayout } = await import(path);
          const bridge = (window as unknown as { __skadiReplay: { scene(): unknown } })
            .__skadiReplay;
          return inspectReplayLayout(bridge.scene());
        }, '/app/testing/sceneInspection.ts');
      await wall.click();
      const fullWall = await layout();
      expect(fullWall.wall.tiles).toHaveLength(69);
      expect(
        fullWall.wall.tiles
          .filter((tile: { willBeDrawn: boolean }) => !tile.willBeDrawn)
          .every(
            (tile: { alpha: number; highlighted: boolean; tile?: number }) =>
              tile.alpha > 0.6 && tile.alpha < 0.8 && !tile.highlighted && tile.tile !== undefined
          )
      ).toBe(true);
      for (const width of deviceScaleFactor === 1 ? [1280, 960] : [960, 800]) {
        await page.setViewportSize({ width, height: 768 });
        const current = await layout();
        expect(current.wall.shown).toBe(true);
        expect(current.wall.bottom).toBeLessThan(current.table.top);
        expect(
          Math.abs(current.wall.top - current.canvas.top - (10 / 1280) * current.canvas.width)
        ).toBeLessThan(1);
        expect(current.table.height).toBeLessThan(1);
        await checkPlayerButtons();
      }
      await screenshot('wall-above-toimen-hand.png');
      const strip = await layout();
      await page.mouse.move(500, strip.wall.top + 20);
      await page.mouse.wheel(5000, 0);
      await expect.poll(async () => (await layout()).wall.scrollOffset).toBeGreaterThan(0);
      await screenshot('unused-wall-tiles.png');
      await page.mouse.wheel(-10000, 0);
      await expect.poll(async () => (await layout()).wall.scrollOffset).toBe(0);
      await page.mouse.move(700, strip.wall.top + 20);
      await page.mouse.down();
      await page.mouse.move(300, strip.wall.top + 20, { steps: 8 });
      await page.mouse.up();
      await expect.poll(async () => (await layout()).wall.scrollOffset).toBeGreaterThan(0);
      await page.mouse.wheel(-10000, 0);
      await expect.poll(async () => (await layout()).wall.scrollOffset).toBe(0);
      await ui.getByRole('button', { name: 'Next turn', exact: true }).click();
      await expect
        .poll(() =>
          page.evaluate(
            () =>
              (
                window as unknown as {
                  __skadiReplay: { state(): { cursor: number } };
                }
              ).__skadiReplay.state().cursor
          )
        )
        .toBe(3);
      await ui.getByRole('button', { name: 'Hide wall', exact: true }).click();
      const restored = await layout();
      expect(restored.wall.shown).toBe(false);
      expect(restored.table.height).toBe(1);
      expect(restored.table.top).toBe(restored.canvas.top);
      await checkPlayerButtons();
      await screenshot('compact-replay-controls.png');
      await ui.getByRole('button', { name: `View as ${replay.name[1]}`, exact: true }).click();
      await expect
        .poll(() =>
          page.evaluate(
            () =>
              (
                window as unknown as {
                  __skadiReplay: { state(): { seat: number } };
                }
              ).__skadiReplay.state().seat
          )
        )
        .toBe(1);
    });
  });
}

test('SKADI-073: central round information stays upright for every replay viewer', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1280, height: 768 });
  const url = new URL('/replay?url=/__replay-facing__.json', process.env.SKADI_URL);
  await page.route(new URL('/__replay-facing__.json', url).href, (route) =>
    route.fulfill({ body: JSON.stringify(replay), contentType: 'application/json' })
  );
  await page.goto(url.href);
  const ui = canvasUi(page);
  await expect(ui.getByRole('button', { name: 'Show wall', exact: true })).toBeEnabled({
    timeout: 30_000,
  });
  const inspect = () =>
    page.evaluate(async (path) => {
      const { inspectReplayLayout } = await import(path);
      const scene = (
        window as unknown as { __skadiReplay: { scene(): unknown } }
      ).__skadiReplay.scene();
      return { uid: (scene as { uid: string }).uid, ...(await inspectReplayLayout(scene)) };
    }, '/app/testing/sceneInspection.ts');
  const baseline = await inspect();
  const compare = async () => {
    const cursor = () =>
      page.evaluate(
        () =>
          (
            window as unknown as { __skadiReplay: { state(): { cursor: number } } }
          ).__skadiReplay.state().cursor
      );
    const previousCursor = await cursor();
    await ui.getByRole('button', { name: 'Show score differences', exact: true }).click();
    await expect(ui.getByRole('button', { name: 'Show scores', exact: true })).toBeVisible();
    expect(await cursor()).toBe(previousCursor);
    await ui.getByRole('button', { name: 'Show scores', exact: true }).click();
  };
  await compare();
  const sceneId = () =>
    page.evaluate(
      () =>
        (
          window as unknown as {
            __skadiReplay: { scene(): { uid: string } };
          }
        ).__skadiReplay.scene().uid
    );
  let previous = baseline.uid;
  for (const name of replay.name.slice(1)) {
    await ui.getByRole('button', { name: `View as ${name}`, exact: true }).click();
    await expect.poll(sceneId, { timeout: 30_000 }).not.toBe(previous);
    const current = await inspect();
    await compare();
    for (let axis = 0; axis < 2; axis++) {
      for (let component = 0; component < 3; component++)
        expect(current.infoAxes[axis][component]).toBeCloseTo(
          baseline.infoAxes[axis][component],
          5
        );
    }
    previous = current.uid;
  }
  await page.screenshot({ path: test.info().outputPath('viewer-facing-table-info.png') });
});
