/* This file is part of Pantheon. SPDX-License-Identifier: GPL-3.0-or-later */

import { type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { test } from './utils/addon-test';
import { canvasUi, expect } from './utils/skadi-canvas';
import { replayIdle } from './utils/skadi-replay';
import { withScreenshotsOnTestFail } from './utils/screenshots';

withScreenshotsOnTestFail();

const replay = readFileSync(
  new URL('../../Common/replay/testdata/usual.json', import.meta.url),
  'utf8'
);
const commands = ['prevRound', 'prevOwn', 'prev', 'play', 'next', 'nextOwn', 'nextRound'];

async function open(page: Page) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => {
    localStorage.setItem('skadi.snowEnabled', 'false');
    localStorage.setItem('skadi.sakuraEnabled', 'false');
  });
  await page.route(new URL('/__transport__.json', process.env.SKADI_URL).href, (route) =>
    route.fulfill({ contentType: 'application/json', body: replay })
  );
  await page.goto(new URL('/replay?url=/__transport__.json', process.env.SKADI_URL).href);
  await expect(
    canvasUi(page).getByRole('button', { name: 'Played rounds', exact: true })
  ).toBeEnabled({ timeout: 30_000 });
  await replayIdle(page);
}

const position = (page: Page) =>
  page.evaluate(() => {
    const state = (window as any).__skadiReplay.state();
    return { round: state.round, cursor: state.cursor, phase: state.phase, playing: state.playing };
  });

async function geometry(page: Page, size = 72) {
  const controls = await canvasUi(page).all();
  const strip = controls.find((control) => control.name === 'replay-transport')!.bounds;
  const targets = commands.map((name) => controls.find((control) => control.name === name)!);
  const scale = targets[0].bounds.width / size;
  expect(strip.height).toBeCloseTo((size / 2) * scale, 0);
  expect(strip.width).toBeCloseTo((7 * size + 48) * scale, 0);
  for (const [index, target] of targets.entries()) {
    const bounds = target.bounds;
    expect(bounds.height).toBeCloseTo(size * scale, 0);
    expect(bounds.x).toBeCloseTo(strip.x + index * (size + 8) * scale, 0);
    expect(bounds.y + bounds.height / 2).toBeCloseTo(strip.y + strip.height / 2, 0);
    const icon = controls.find((control) => control.name === `replay-${target.name}-icon`)!;
    expect(icon.bounds.width).toBeCloseTo((size * 5 * scale) / 12, 0);
    expect(icon.bounds.height).toBeCloseTo(icon.bounds.width, 0);
  }
  return { strip, targets };
}

for (const touch of [false, true]) {
  test.describe(touch ? 'compact touch replay strip' : 'desktop replay strip', () => {
    test.use({
      viewport: touch ? { width: 640, height: 384 } : { width: 1280, height: 768 },
      deviceScaleFactor: touch ? 2 : 1,
      hasTouch: touch,
    });
    test('joined half-height strip retains upper and lower input margins', async ({ page }) => {
      await open(page);
      const { strip, targets } = await geometry(page);
      const handTop = await page.locator('.applicationCanvas').evaluate((element) => {
        const canvas = element as HTMLCanvasElement & { skadiScene(): any };
        const top = Math.min(
          ...canvas
            .skadiScene()
            .tiles.filter((tile: any) => tile.side === 0 && tile.zone === 'hand' && tile.visible)
            .map((tile: any) => tile.bounds[1])
        );
        const bounds = canvas.getBoundingClientRect();
        return bounds.y + (top * bounds.height) / 768;
      });
      expect(Math.abs(strip.y + strip.height - handTop)).toBeLessThan(
        (8 * targets[0].bounds.width) / 72
      );
      const initial = await position(page);
      const press = async (command: string, bottom: boolean) => {
        const bounds = targets.find((target) => target.name === command)!.bounds;
        const x = bounds.x + bounds.width / 2;
        const y = bottom ? bounds.y + bounds.height - 2 : bounds.y + 2;
        expect(y < strip.y || y > strip.y + strip.height).toBe(true);
        if (touch) await page.touchscreen.tap(x, y);
        else await page.mouse.click(x, y);
        await replayIdle(page);
      };
      // Disabled targets and the thin seams must not click through to the table.
      await press('prevRound', false);
      await press('prevRound', true);
      expect(await position(page)).toEqual(initial);
      const next = targets.find((target) => target.name === 'next')!.bounds;
      const seam = { x: next.x - 4 * (next.width / 72), y: strip.y + 2 };
      if (touch) await page.touchscreen.tap(seam.x, seam.y);
      else await page.mouse.click(seam.x, seam.y);
      expect(await position(page)).toEqual(initial);

      await press('next', false);
      await expect.poll(() => position(page)).toMatchObject({ cursor: 3 });
      await press('prev', true);
      await expect.poll(() => position(page)).toEqual(initial);
      await press('nextRound', true);
      await expect.poll(() => position(page)).toMatchObject({ round: 1 });
      await press('prevRound', false);
      await expect.poll(() => position(page)).toMatchObject({ round: 0 });

      // Continuous paint spans the former gaps, beyond each icon's own target.
      await page.mouse.move(10, 10);
      const pixels = await page.locator('.applicationCanvas').evaluate(
        (element, gaps) => {
          const canvas = element as HTMLCanvasElement;
          void (window as any).__skadiUi.frame();
          const gl = canvas.getContext('webgl2')!;
          const box = canvas.getBoundingClientRect();
          return gaps.map(({ x, y }) => {
            const pixel = new Uint8Array(4);
            gl.readPixels(
              Math.floor(((x - box.x) * canvas.width) / box.width),
              canvas.height - 1 - Math.floor(((y - box.y) * canvas.height) / box.height),
              1,
              1,
              gl.RGBA,
              gl.UNSIGNED_BYTE,
              pixel
            );
            return [...pixel];
          });
        },
        targets.slice(0, -1).map(({ bounds }) => ({
          x: bounds.x + bounds.width + bounds.width / 72,
          y: strip.y + strip.height / 2,
        }))
      );
      for (const pixel of pixels) expect(pixel).toEqual([60, 41, 74, 255]);
      await page.screenshot({ path: test.info().outputPath('compact-joined-replay-strip.png') });
    });
  });
}

test('joined replay strip retains full targets on round and session results', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 768 });
  await open(page);
  await page.evaluate(() => {
    const bridge = (window as any).__skadiReplay;
    bridge.seek(0, bridge.state().game.rounds[0].events.length);
  });
  await replayIdle(page);
  await canvasUi(page).getByRole('button', { name: 'Next turn', exact: true }).click();
  await expect.poll(() => position(page)).toMatchObject({ phase: 'roundResults' });
  await geometry(page);
  await page.evaluate(() => {
    const bridge = (window as any).__skadiReplay;
    bridge.seek(bridge.state().game.rounds.length - 1, 1);
  });
  await replayIdle(page);
  await canvasUi(page).getByRole('button', { name: 'Next round', exact: true }).click();
  await expect.poll(() => position(page)).toMatchObject({ phase: 'sessionResults' });
  const { strip, targets } = await geometry(page, 60);
  const previous = targets.find((target) => target.name === 'prev')!.bounds;
  await page.mouse.click(previous.x + previous.width / 2, previous.y + previous.height - 2);
  await expect.poll(() => position(page)).toMatchObject({ phase: 'roundResults' });
  expect(strip.y + strip.height).toBeLessThan(768);
});
