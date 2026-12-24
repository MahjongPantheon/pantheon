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

for (const effect of ['riichi', 'win']) {
  test(`replay wall keeps ${effect} geometry and bloom in the physical table viewport`, async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await page.setViewportSize({ width: 960, height: 720 });
    await page.addInitScript(() => {
      const shaders = new WeakSet<WebGLShader>();
      const programs = new WeakSet<WebGLProgram>();
      const active = new WeakMap<WebGL2RenderingContext, boolean>();
      const source = WebGL2RenderingContext.prototype.shaderSource;
      WebGL2RenderingContext.prototype.shaderSource = function (shader, code) {
        if (code.includes('uniform float uBloomPass')) shaders.add(shader);
        source.call(this, shader, code);
      };
      const attach = WebGL2RenderingContext.prototype.attachShader;
      WebGL2RenderingContext.prototype.attachShader = function (program, shader) {
        if (shaders.has(shader)) programs.add(program);
        attach.call(this, program, shader);
      };
      const use = WebGL2RenderingContext.prototype.useProgram;
      WebGL2RenderingContext.prototype.useProgram = function (program) {
        active.set(this, !!program && programs.has(program));
        use.call(this, program);
      };
      (window as any).__effectDraws = [];
      const draw = WebGL2RenderingContext.prototype.drawArrays;
      WebGL2RenderingContext.prototype.drawArrays = function (...args) {
        if (active.get(this)) {
          const records = (window as any).__effectDraws;
          records.push({
            offscreen: this.getParameter(this.FRAMEBUFFER_BINDING) !== null,
            viewport: [...this.getParameter(this.VIEWPORT)],
          });
          if (records.length > 200) records.shift();
        }
        draw.apply(this, args);
      };
    });
    await page.goto(new URL('/__scene-tests__', process.env.SKADI_URL).href);
    await page.waitForFunction(() => (window as any).__skadiSceneTest);
    await page.evaluate(() => (window as any).__skadiSceneTest.whenIdle());
    await page.evaluate(async () => {
      const path = '/app/testing/sceneInspection.ts';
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
    });
    await page.evaluate(async (kind) => {
      const path = '/app/testing/sceneInspection.ts';
      const { currentScene } = await import(path);
      const scene = currentScene();
      const state = scene.state();
      const round = state.currentRound;
      if (kind === 'riichi') {
        const tile = round.hand.at(-1);
        round.hand = round.hand.filter((id: number) => id !== tile);
        round.drawnTile = null;
        round.discards[0] = [tile];
        round.riichi[0] = true;
        round.riichiOnTile = [0, 0, 0, 0];
      } else {
        const tile = round.hand.at(-1);
        state.currentGame.roundConfirmationScreen = {
          status: { type: 'tsumo', winnerId: state.playerId },
          revealedHands: {
            [state.playerId]: { hand: round.hand, drawnTile: tile, winningTile: tile },
          },
        };
      }
      (window as any).__effectDraws.length = 0;
      scene.client.update(JSON.stringify(state), performance.now());
    }, effect);
    await expect
      .poll(() => page.evaluate(() => (window as any).__effectDraws.length))
      .toBeGreaterThan(0);
    const records = await page.evaluate(
      () => (window as any).__effectDraws as { offscreen: boolean; viewport: number[] }[]
    );
    const size = await page.locator('canvas.applicationCanvas').evaluate((node) => ({
      width: (node as HTMLCanvasElement).width,
      height: (node as HTMLCanvasElement).height,
    }));
    const zoom = 688 / 768;
    const expected = [
      Math.trunc(((1280 - 1280 * zoom) / 2 / 1280) * size.width),
      0,
      Math.trunc(size.width * zoom),
      Math.trunc(size.height * zoom),
    ];
    expect(records.some((record) => !record.offscreen)).toBe(true);
    expect(records.some((record) => record.offscreen)).toBe(true);
    for (const record of records) {
      const target = record.offscreen ? expected.map((value) => Math.trunc(value / 2)) : expected;
      expect(record.viewport).toEqual(target);
    }
  });
}
