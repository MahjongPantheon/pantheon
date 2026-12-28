/* This file is part of Pantheon. SPDX-License-Identifier: GPL-3.0-or-later */

import { test } from './utils/addon-test';
import { expect } from '@playwright/test';
import { withScreenshotsOnTestFail } from './utils/screenshots';

withScreenshotsOnTestFail();
test.use({ viewport: { width: 1280, height: 768 } });

test('payment scores keep a fixed right edge while cached placements reveal in rank order', async ({
  page,
}) => {
  test.setTimeout(90_000);
  const modules: string[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).pathname === '/app/testing/sceneInspection.ts')
      modules.push(request.url());
  });
  await page.clock.install({ time: new Date('2026-07-01T12:00:00Z') });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto(new URL('/__scene-tests__', process.env.SKADI_URL).href);
  await page.waitForFunction(() => (window as any).__skadiSceneTest);
  await page.evaluate(() => (window as any).__skadiSceneTest.whenIdle());
  await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 1000));
  await page.evaluate(() => (window as any).__skadiSceneTest.previewRoundResult('draw'));
  await expect
    .poll(async () => {
      await page.clock.runFor(16);
      return page
        .locator('.applicationCanvas')
        .evaluate((element: any) => !!element.skadiState().currentGame.roundConfirmationScreen);
    })
    .toBe(true);
  // The viewer is third: reveal order must follow final rank rather than card/seat order.
  await page.locator('.applicationCanvas').evaluate((element: any) => {
    const state = element.skadiState();
    const scores = state.currentGame.roundConfirmationScreen.settlement.scores;
    for (const [id, after] of [
      [101, 15000],
      [-1, 30000],
      [-2, 45000],
      [-3, 10000],
    ])
      scores[id].after = after;
    state.connection = { ...state.connection, presentationEpoch: 100 };
    element.skadiApply(state);
  });
  const frame = () =>
    page.locator('.applicationCanvas').evaluate(async (element: any, paths) => {
      let native;
      for (const path of paths) {
        const scene = (await import(path)).currentScene();
        if (scene?.canvas === element) {
          native = scene;
          break;
        }
      }
      if (!native) throw new Error('Active native scene is unavailable');
      native.client.probe_frames(true);
      void (window as any).__skadiUi.frame();
      const scene = element.skadiScene();
      const controls = element.skadiControls();
      const places = controls
        .filter((control: any) => control.name.startsWith('round-result-place-'))
        .sort((a: any, b: any) => a.metadata.place - b.metadata.place);
      let pixels: number[] = [];
      if (places.length) {
        const rect = places[0].bounds;
        const canvasRect = element.getBoundingClientRect();
        const scale = element.width / canvasRect.width;
        const width = Math.round(rect.width * scale),
          height = Math.round(rect.height * scale);
        const bytes = new Uint8Array(width * height * 4);
        const gl = element.getContext('webgl2');
        gl.readPixels(
          Math.round((rect.x - canvasRect.x) * scale),
          element.height - Math.round((rect.y - canvasRect.y + rect.height) * scale),
          width,
          height,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          bytes
        );
        pixels = Array.from(bytes);
      }
      native.client.probe_frames(false);
      return {
        elapsed: scene.roundResultsElapsedMs as number | null,
        paints: scene.paintCounts.skadi_hud as number,
        uploads: scene.paintCounts.skadi_placements as number,
        amounts: controls
          .filter(
            (control: { name: string }) =>
              control.name.startsWith('round-result-score-') ||
              /^round-result--?\d+-2$/.test(control.name)
          )
          .map((control: any) => ({
            name: control.name,
            text: control.text,
            align: control.textAlign,
            bounds: control.bounds,
          })) as Array<{
          name: string;
          text: string;
          align: string;
          bounds: { x: number; y: number; width: number; height: number };
        }>,
        places: places.map((control: any) => ({
          name: control.name,
          alpha: control.alpha,
        })) as Array<{
          name: string;
          alpha: number;
        }>,
        pixels,
      };
    }, modules);
  await expect
    .poll(
      async () => {
        await page.clock.runFor(128);
        return (await frame()).places.length;
      },
      { timeout: 20_000, intervals: [0] }
    )
    .toBe(4);
  const advance = async (target: number) => {
    const elapsed = (await frame()).elapsed!;
    expect(elapsed).toBeLessThanOrEqual(target);
    await page.clock.runFor(target - elapsed);
    return frame();
  };
  const beforeTransfer = await advance(400);
  expect(beforeTransfer.amounts).toHaveLength(8);
  for (const time of [700, 1000, 1299]) {
    const moving = await advance(time);
    for (const amount of beforeTransfer.amounts) {
      const current = moving.amounts.find((control) => control.name === amount.name)!;
      expect(current.align).toBe('right');
      expect(current.bounds).toEqual(amount.bounds);
      if (amount.name.startsWith('round-result-score-')) {
        const id = amount.name.slice('round-result-score-'.length);
        const delta = moving.amounts.find((control) => control.name === `round-result-${id}-2`)!;
        expect(current.bounds.x + current.bounds.width).toBe(delta.bounds.x + delta.bounds.width);
        expect(current.text).not.toBe(amount.text);
      } else {
        expect(current.text).toBe(amount.text);
      }
    }
  }
  const hidden = await frame();
  expect(hidden.places.map((place) => place.name)).toEqual([
    'round-result-place--2',
    'round-result-place--1',
    'round-result-place-101',
    'round-result-place--3',
  ]);
  expect(hidden.places.map((place) => place.alpha)).toEqual([0, 0, 0, 0]);
  const initial = await advance(1300);
  const middle = await advance(1350);
  expect(middle.places.map((place) => place.alpha)).toEqual([0.5, 0, 0, 0]);
  const first = await advance(1400);
  expect(first.places.map((place) => place.alpha)).toEqual([1, 0, 0, 0]);
  expect(middle.paints).toBe(initial.paints);
  expect(first.paints).toBe(initial.paints);
  const difference = (pixels: number[]) =>
    pixels.reduce((sum, byte, index) => sum + Math.abs(byte - hidden.pixels[index]), 0);
  const ink = difference(first.pixels);
  expect(ink).toBeGreaterThan(10_000);
  expect(difference(middle.pixels) / ink).toBeCloseTo(0.5, 1);
  for (let rank = 2; rank <= 4; rank++) {
    const start = 1300 + (rank - 1) * 600;
    const before = await advance(start);
    const halfway = await advance(start + 50);
    const complete = await advance(start + 100);
    expect(before.places.map((place) => place.alpha)).toEqual(
      [1, 2, 3, 4].map((place) => Number(place < rank))
    );
    expect(halfway.places[rank - 1].alpha).toBe(0.5);
    expect(complete.places.map((place) => place.alpha)).toEqual(
      [1, 2, 3, 4].map((place) => Number(place <= rank))
    );
    expect(halfway.paints).toBe(before.paints);
    expect(complete.paints).toBe(before.paints);
    expect(complete.uploads).toBe(hidden.uploads);
  }
  await page.screenshot({ path: test.info().outputPath('payment-placements.png') });
});
