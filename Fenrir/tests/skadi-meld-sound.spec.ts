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

test.use({ launchOptions: { args: ['--autoplay-policy=no-user-gesture-required'] } });
for (const type of ['chi', 'pon', 'daiminkan', 'ankan', 'shominkan']) {
  test(`${type} take sound waits for meld placement after the declaration`, async ({ page }) => {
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
      (window as any).__meldCues = [];
      const start = AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start = function (...args) {
        if (/\/meld(?:[.-]|$)/.test(buffers.get(this.buffer!) ?? ''))
          (window as any).__meldCues.push(performance.now());
        start.apply(this, args);
      };
    });
    await page.goto(new URL('/__scene-tests__?audio', process.env.SKADI_URL).href);
    await page.waitForFunction(() => (window as any).__skadiSceneTest);
    await page.evaluate(() => (window as any).__skadiSceneTest.whenIdle());
    await page.evaluate(() => (window as any).__skadiSceneTest.load('after-discard'));
    const pon = { type: 'pon', tileIds: [0, 1, 2], takenId: 0, takenFrom: 101 };
    if (type === 'shominkan') {
      await page.evaluate((meld) => (window as any).__skadiSceneTest.declareMeld(1, meld), pon);
      await page.evaluate(() => (window as any).__skadiSceneTest.whenIdle());
    }
    const cues = () => page.evaluate(() => (window as any).__meldCues as number[]);
    const before = (await cues()).length;
    await page.clock.install();
    await page.clock.pauseAt(new Date(Date.now() + 1000));
    const meld =
      type === 'chi'
        ? { ...pon, type, tileIds: [0, 5, 9] }
        : type === 'pon'
          ? pon
          : type === 'ankan'
            ? { type, tileIds: [24, 25, 26, 27] }
            : type === 'shominkan'
              ? { ...pon, type, tileIds: [0, 1, 2, 3], upgradeTileId: 3 }
              : { ...pon, type, tileIds: [0, 1, 2, 3] };
    const declared = await page.evaluate((call) => {
      (window as any).__skadiSceneTest.declareMeld(1, call);
      return performance.now();
    }, meld);
    await page.clock.runFor(1280);
    expect(
      (await page.evaluate(() => (window as any).__skadiSceneTest.inspect())).activity.presentation
        .busy
    ).toBe(true);
    expect(await cues()).toHaveLength(before);
    await page.clock.runFor(400);
    const played = await cues();
    expect(played).toHaveLength(before + 1);
    expect(played.at(-1)! - declared).toBeGreaterThanOrEqual(1550);
    await page.clock.runFor(320);
    expect(await cues()).toHaveLength(before + 1);
    await page.clock.resume();
  });
}
