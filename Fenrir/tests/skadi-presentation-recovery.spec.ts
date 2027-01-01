/* This file is part of Pantheon. SPDX-License-Identifier: GPL-3.0-or-later */

import type { Page } from '@playwright/test';
import { test } from './utils/addon-test';
import { canvasUi, expect } from './utils/skadi-canvas';
import { pauseSkadiTime } from './utils/skadi-clock';

type PlaybackCanvas = HTMLCanvasElement & {
  skadiPlayback: { pauseRendering(paused: boolean): void };
};

async function setup(page: Page) {
  await page.clock.install();
  await page.goto(new URL('/__scene-tests__', process.env.SKADI_URL).href);
  await page.waitForFunction(() => (window as any).__skadiSceneTest);
  await page.evaluate(() => (window as any).__skadiSceneTest.whenIdle());
  await page.evaluate(() => (window as any).__skadiSceneTest.load('after-discard'));
  await page.evaluate(() => (window as any).__skadiSceneTest.whenIdle());
  await pauseSkadiTime(page);
}

for (const type of ['draw', 'abortiveDraw'] as const) {
  test(`${type} waits for the final discard even when its first frame is delayed`, async ({
    page,
  }) => {
    await setup(page);
    await page.evaluate(async () => {
      const path = '/app/testing/sceneInspection.ts';
      const { currentScene } = await import(path);
      const scene = currentScene();
      scene.canvas.skadiPlayback.pauseRendering(true);
      const state = scene.state();
      state.currentRound.discards[1].push(132);
      state.currentRound.lastDiscard = 132;
      scene.client.update(JSON.stringify(state), performance.now());
    });
    // Socket ingress continues after a flight's nominal duration has elapsed,
    // while no actual table frame has presented that discard yet.
    await page.clock.fastForward(1000);
    await page.evaluate(async (outcome) => {
      const path = '/app/testing/sceneInspection.ts';
      const { currentScene } = await import(path);
      const scene = currentScene();
      const state = scene.state();
      state.currentGame.roundConfirmationScreen = {
        status: { type: outcome, tenpaiIds: [], roundIndex: 0, honbaCount: 0, riichi: [] },
        confirmed: false,
      };
      scene.client.update(JSON.stringify(state), performance.now());
      scene.canvas.skadiPlayback.pauseRendering(false);
    }, type);
    const ui = canvasUi(page);
    await page.clock.runFor(200);
    await expect(ui.getByRole('img', { name: 'Draw', exact: true })).toBeHidden();
    await expect(ui.getByRole('dialog', { name: 'Round results', exact: true })).toBeHidden();
    await page.clock.runFor(450);
    await expect(ui.getByRole('img', { name: 'Draw', exact: true })).toBeVisible();
    expect(
      await page.evaluate(async () => {
        const path = '/app/testing/sceneInspection.ts';
        const { currentScene } = await import(path);
        const scene = currentScene();
        const state = JSON.parse(scene.client.scene_inspect());
        return state.tiles.find((tile: any) => tile.id === 132 && tile.zone === 'discard');
      })
    ).toMatchObject({ id: 132, zone: 'discard', flying: false });
  });
}

for (const hidden of [false, true]) {
  test(`refocusing a ${hidden ? 'hidden tab' : 'visible window'} instantly restores the latest decision`, async ({
    page,
  }) => {
    await setup(page);
    await page.evaluate((hide) => {
      window.dispatchEvent(new Event('blur'));
      if (hide) {
        Object.defineProperty(document, 'hidden', { configurable: true, value: true });
        document.dispatchEvent(new Event('visibilitychange'));
      }
      document
        .querySelector<PlaybackCanvas>('.applicationCanvas')!
        .skadiPlayback.pauseRendering(true);
    }, hidden);
    await page.evaluate(() => {
      for (const tile of [132, 133, 134]) {
        (window as any).__skadiSceneTest.offerMelds(true, tile);
      }
    });
    await page.clock.fastForward(5000);
    const resumed = await page.evaluate(async (hide) => {
      if (hide) {
        Object.defineProperty(document, 'hidden', { configurable: true, value: false });
        document.dispatchEvent(new Event('visibilitychange'));
      }
      window.dispatchEvent(new Event('focus'));
      const path = '/app/testing/sceneInspection.ts';
      const { currentScene } = await import(path);
      const scene = currentScene();
      return {
        state: scene.state(),
        presentation: JSON.parse(scene.client.scene_inspect()).activity.presentation,
      };
    }, hidden);
    expect(resumed.presentation).toMatchObject({ busy: false, pending: 0 });
    expect(resumed.state.currentRound.discards[1].slice(-3)).toEqual([132, 133, 134]);
    await page.clock.runFor(32);
    await expect(canvasUi(page).getByRole('button', { name: 'Ron', exact: true })).toBeEnabled();
    const scene = await page.evaluate(async () => {
      const path = '/app/testing/sceneInspection.ts';
      const { currentScene } = await import(path);
      return JSON.parse(currentScene().client.scene_inspect());
    });
    expect(scene.activity.presentation).toMatchObject({ busy: false, pending: 0 });
    expect(scene.tiles.filter((tile: any) => [132, 133, 134].includes(tile.id))).toHaveLength(3);
    expect(scene.tiles.filter((tile: any) => tile.flying)).toEqual([]);
  });
}
