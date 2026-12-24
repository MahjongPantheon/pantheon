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

test.use({ launchOptions: { args: ['--autoplay-policy=no-user-gesture-required'] } });

test('action controls and one cue wait for landing; submitted clocks stay hidden', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const names = new WeakMap<ArrayBuffer, string>();
    const buffers = new WeakMap<AudioBuffer, string>();
    const bytes = Response.prototype.arrayBuffer;
    Response.prototype.arrayBuffer = async function () {
      const result = await bytes.call(this);
      names.set(result, this.url);
      return result;
    };
    const decode = AudioContext.prototype.decodeAudioData;
    AudioContext.prototype.decodeAudioData = function (data, ...args) {
      return decode.call(this, data, ...args).then((buffer) => {
        buffers.set(buffer, names.get(data) ?? '');
        return buffer;
      });
    };
    (window as any).__playedClips = [];
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      (window as any).__playedClips.push(buffers.get(this.buffer!));
      start.apply(this, args);
    };
  });
  await page.goto(new URL('/__scene-tests__?audio', process.env.SKADI_URL).href);
  await page.waitForFunction(() => (window as any).__skadiSceneTest);
  await page.evaluate(() => (window as any).__skadiSceneTest.whenIdle());
  await page.evaluate(() => (window as any).__skadiSceneTest.load('after-discard'));
  await page.clock.install();
  await page.clock.pauseAt(new Date(Date.now() + 1000));
  const ui = canvasUi(page);
  const cues = () =>
    page.evaluate(
      () =>
        (window as any).__playedClips.filter((url: string) => /\/action(?:[.-]|$)/.test(url)).length
    );
  const before = await cues();
  await page.evaluate(async () => {
    const path = '/app/testing/sceneInspection.ts';
    const { currentScene } = await import(path);
    const scene = currentScene();
    const state = scene.state();
    state.currentRound.discards[1].push(132);
    state.currentRound.lastDiscard = 132;
    state.currentRound.canDiscard = false;
    state.currentRound.actions = { canDoRon: true };
    state.clock = null;
    scene.client.update(JSON.stringify(state), performance.now());
  });
  await page.clock.runFor(200);
  await expect(ui.getByRole('button', { name: 'Ron', exact: true })).toBeHidden();
  expect(await cues()).toBe(before);
  await page.clock.runFor(400);
  await expect(ui.getByRole('button', { name: 'Ron', exact: true })).toBeVisible();
  expect(await cues()).toBe(before + 1);
  const clock = async (id: number) =>
    page.evaluate(async (requestId) => {
      const path = '/app/testing/sceneInspection.ts';
      const { currentScene } = await import(path);
      const scene = currentScene();
      const state = scene.state();
      state.ownClock = true;
      state.clock = {
        kind: 'decision',
        requestId,
        presentedAt: Date.now(),
        turnMs: 9000,
        reserveMs: 20000,
      };
      scene.client.update(JSON.stringify(state), performance.now());
    }, id);
  await clock(55);
  await page.clock.runFor(32);
  expect(await cues()).toBe(before + 1);
  await clock(56);
  await page.clock.runFor(32);
  expect(await cues()).toBe(before + 2);
  expect((await ui.all()).some((c) => c.name === 'hud-clock-panel' && c.visible)).toBe(true);
  await ui.getByRole('button', { name: 'Pass', exact: true }).click();
  await page.clock.runFor(32);
  expect((await ui.all()).some((c) => c.name === 'hud-clock-panel' && c.visible)).toBe(false);
  // The transport can deliver the turn before clearing the previous clock.
  await page.evaluate(async () => {
    const path = '/app/testing/sceneInspection.ts';
    const { currentScene } = await import(path);
    const scene = currentScene();
    const state = scene.state();
    state.currentRound.actions = {};
    scene.client.update(JSON.stringify(state), performance.now());
  });
  await page.clock.runFor(300);
  expect((await ui.all()).some((c) => c.name === 'hud-clock-panel' && c.visible)).toBe(false);
});
