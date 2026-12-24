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

import { test, expect } from '@playwright/test';

type PreviewSound = {
  loop: boolean;
  duration: number;
  rms: number;
  gain: number;
  stopped: boolean;
  ended: boolean;
};
declare global {
  interface Window {
    __declarationAudio: PreviewSound[];
  }
}

test('declaration preview auditions normalized recordings and background music without changing saved audio settings', async ({
  page,
}) => {
  test.setTimeout(90000);
  const preferences = {
    music: false,
    voices: true,
    effects: true,
    musicVolume: 0.4,
    voicesVolume: 0.5,
    effectsVolume: 1,
  };
  await page.addInitScript((saved) => {
    localStorage.setItem('skadi.audio', JSON.stringify(saved));
    window.__declarationAudio = [];
    let lastGain: GainNode | undefined;
    const nodes = new WeakMap<AudioBufferSourceNode, PreviewSound>();
    const createGain = AudioContext.prototype.createGain;
    AudioContext.prototype.createGain = function () {
      lastGain = createGain.call(this);
      return lastGain;
    };
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      start.apply(this, args);
      if (!this.buffer) return;
      const samples = this.buffer.getChannelData(0);
      let sum = 0;
      for (const sample of samples) sum += sample * sample;
      const gain = lastGain;
      const event = {
        loop: this.loop,
        duration: this.buffer.duration,
        rms: Math.sqrt(sum / samples.length),
        get gain() {
          return gain?.gain.value ?? 0;
        },
        stopped: false,
        ended: false,
      };
      window.__declarationAudio.push(event);
      nodes.set(this, event);
      this.addEventListener(
        'ended',
        () => {
          event.ended = true;
        },
        { once: true }
      );
    };
    const stop = AudioBufferSourceNode.prototype.stop;
    AudioBufferSourceNode.prototype.stop = function (when = 0) {
      const event = nodes.get(this);
      if (event) event.stopped = true;
      stop.call(this, when);
    };
  }, preferences);
  await page.goto(new URL('/declaration-preview', process.env.SKADI_URL).href);
  await expect(page.getByText('Ready', { exact: true })).toHaveCount(4);
  expect(await page.evaluate(() => window.__declarationAudio)).toEqual([]);
  await expect(page.getByRole('slider', { name: 'Speech volume', exact: true })).toHaveValue('50');
  await expect(page.getByRole('slider', { name: 'Music volume', exact: true })).toHaveValue('40');
  const music = page.getByRole('checkbox', { name: 'Background music', exact: true });
  await music.check();
  await expect
    .poll(() => page.evaluate(() => window.__declarationAudio.filter((event) => event.loop).length))
    .toBe(1);
  const musicTrack = () =>
    page
      .locator('canvas.applicationCanvas')
      .evaluate(
        (canvas: HTMLCanvasElement) =>
          (canvas as HTMLCanvasElement & { skadiStatus(): { music: string | null } }).skadiStatus()
            .music
      );
  await expect.poll(musicTrack).toBe('audio/game');
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect.poll(musicTrack).toBe('audio/game');
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    document.dispatchEvent(new Event('visibilitychange'));
    Object.defineProperty(document, 'hidden', { configurable: true, value: false });
    document.dispatchEvent(new Event('visibilitychange'));
    Reflect.deleteProperty(document, 'hidden');
  });
  await expect
    .poll(() =>
      page
        .locator('canvas.applicationCanvas')
        .evaluate(
          (canvas: HTMLCanvasElement) =>
            (
              canvas as HTMLCanvasElement & { skadiScene(): { announcements: unknown[] } }
            ).skadiScene().announcements.length
        )
    )
    .toBe(4);
  await expect.poll(musicTrack).toBe('audio/game');

  const voices = () =>
    page.evaluate(() => window.__declarationAudio.filter((event) => !event.loop));
  const expected = async (character: string, action: string) =>
    page.evaluate(
      async ({ character: voiceCharacter, action: voiceAction }) => {
        const context = new AudioContext();
        const file = await fetch(`/assets/characters/${voiceCharacter}/${voiceAction}.mp3`);
        const buffer = await context.decodeAudioData(await file.arrayBuffer());
        const samples = buffer.getChannelData(0);
        let sum = 0;
        for (const sample of samples) sum += sample * sample;
        await context.close();
        return {
          duration: buffer.duration,
          rms: Math.sqrt(sum / samples.length),
          gain: 0.65 * 0.5,
        };
      },
      { character, action }
    );
  for (const [seat, portrait, action] of [
    ['You (bottom)', 'female13_bond', 'pon'],
    ['You (bottom)', 'female8', 'tsumo'],
    ['Right player', 'charbot', 'chi'],
  ]) {
    await page.getByLabel(`${seat} portrait`, { exact: true }).selectOption(portrait);
    await page.getByLabel(`${seat} declaration`, { exact: true }).selectOption(action);
    const play = page.getByRole('button', { name: `Play ${seat} speech`, exact: true });
    await expect(play).toBeEnabled();
    const reference = await expected(portrait.replace(/_bond$/, ''), action);
    const count = (await voices()).length;
    await play.click();
    await expect.poll(async () => (await voices()).length).toBe(count + 1);
    const voice = (await voices()).at(-1)!;
    expect(voice.duration).toBe(reference.duration);
    expect(voice.rms).toBe(reference.rms);
    expect(voice.gain).toBeCloseTo(reference.gain, 5);
    await play.click();
    await expect.poll(async () => (await voices()).length).toBe(count + 2);
    expect((await voices()).slice(0, -1).every((event) => event.stopped || event.ended)).toBe(true);
    expect(await musicTrack()).toBe('audio/game');
  }
  await page.getByLabel('Right player declaration', { exact: true }).selectOption('draw');
  await expect(
    page.getByRole('button', { name: 'Play Right player speech', exact: true })
  ).toBeDisabled();
  await page.getByRole('slider', { name: 'Speech volume', exact: true }).press('Home');
  for (const seat of ['You (bottom)', 'Right player', 'Opposite player', 'Left player']) {
    await expect(
      page.getByRole('button', { name: `Play ${seat} speech`, exact: true })
    ).toBeDisabled();
  }
  await music.uncheck();
  await expect.poll(musicTrack).toBeNull();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('skadi.audio')!))).toEqual(
    preferences
  );
});
