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

import {
  authUi,
  chooseLogin,
  createReturningSkadiAccounts as createTestAccounts,
} from './utils/skadi-auth';
import { test } from './utils/addon-test';
import { type Page } from '@playwright/test';
import { canvasUi, expect } from './utils/skadi-canvas';
import { clickSceneTile } from './utils/skadi-hud';
import { withScreenshotsOnTestFail } from './utils/screenshots';

withScreenshotsOnTestFail();
// Also exercise startup without a fresh gesture; blocked autoplay is covered by the audio unit suite.
test.use({ launchOptions: { args: ['--autoplay-policy=no-user-gesture-required'] } });

test.afterEach(async ({ page }, info) => {
  if (info.status === info.expectedStatus || page.isClosed()) return;
  await info.attach('audio-diagnostics', {
    contentType: 'application/json',
    body: JSON.stringify(
      await page.evaluate(() => ({
        events: window.__audioEvents,
        controls: (
          document.querySelector('.applicationCanvas') as HTMLCanvasElement & {
            skadiControls(): unknown[];
          }
        )?.skadiControls(),
      }))
    ),
  });
});

type AudioEvent = {
  duration: number;
  loop: boolean;
  active: boolean;
  rms: number;
  state: string;
  at: number;
  stopDelay?: number;
  endedAt?: number;
  initialGain?: number;
};
declare global {
  interface Window {
    __audioEvents: AudioEvent[];
  }
}

async function probeAudio(page: Page) {
  await page.addInitScript(() => {
    window.__audioEvents = [];
    const playing = new WeakMap<AudioBufferSourceNode, AudioEvent>();
    let latestGain: GainNode | undefined;
    const scheduledGains = new WeakMap<AudioParam, number>();
    const setValue = AudioParam.prototype.setValueAtTime;
    AudioParam.prototype.setValueAtTime = function (value, when) {
      scheduledGains.set(this, value);
      return setValue.call(this, value, when);
    };
    const createGain = AudioContext.prototype.createGain;
    AudioContext.prototype.createGain = function () {
      latestGain = createGain.call(this);
      return latestGain;
    };
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      start.apply(this, args);
      const samples = this.buffer?.getChannelData(0);
      if (!samples || !this.buffer) return;
      let sum = 0;
      const size = Math.min(samples.length, 44100);
      for (let index = 0; index < size; index++) sum += samples[index] ** 2;
      const event: AudioEvent = {
        duration: this.buffer.duration,
        loop: this.loop,
        active: true,
        rms: Math.sqrt(sum / size),
        state: this.context.state,
        at: performance.now(),
        initialGain: latestGain
          ? (scheduledGains.get(latestGain.gain) ?? latestGain.gain.value)
          : undefined,
      };
      window.__audioEvents.push(event);
      playing.set(this, event);
      this.addEventListener(
        'ended',
        () => {
          event.active = false;
          event.endedAt = performance.now();
        },
        { once: true }
      );
    };
    const stop = AudioBufferSourceNode.prototype.stop;
    AudioBufferSourceNode.prototype.stop = function (when = 0) {
      stop.call(this, when);
      const event = playing.get(this);
      if (event) event.stopDelay = Math.max(0, when - this.context.currentTime);
    };
  });
}
const music = (page: Page) =>
  page.evaluate(() => window.__audioEvents.filter((event) => event.loop && event.active));
const effects = (page: Page) =>
  page.evaluate(() =>
    window.__audioEvents
      .filter((event) => !event.loop)
      .map((event) => Math.round(event.duration * 1000))
  );

const matchingEffects = (page: Page, clip: Pick<AudioEvent, 'duration' | 'rms'>) =>
  page.evaluate(
    (expected) =>
      window.__audioEvents.filter(
        (event) => !event.loop && event.duration === expected.duration && event.rms === expected.rms
      ),
    clip
  );

for (const enabled of [true, false]) {
  test(`own decision ticks in its final five seconds including reserve with Effects ${enabled ? 'on' : 'off'}`, async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await probeAudio(page);
    await page.addInitScript(
      (effectsEnabled) =>
        localStorage.setItem(
          'skadi.audio',
          JSON.stringify({ music: false, effects: effectsEnabled, voices: false })
        ),
      enabled
    );
    await page.clock.install();
    await page.goto(new URL('/__scene-tests__?audio', process.env.SKADI_URL).href);
    await expect.poll(() => page.evaluate(() => !!window.__skadiSceneTest)).toBe(true);
    await page.evaluate(() => window.__skadiSceneTest.whenIdle());
    const click = await decodedClip(page, 'click.mp3');
    await page.clock.pauseAt(new Date(Date.now() + 1000));
    const count = async () => (await matchingEffects(page, click)).length;
    const before = await count();
    await page.evaluate(() =>
      window.__skadiSceneTest.previewTiming('decision', { reserveMs: 2000 })
    );
    await page.clock.runFor(100);
    expect((await page.evaluate(() => window.__skadiSceneTest.gameStatus())).timer).toBe('2+5');
    await page.clock.fastForward(1000);
    expect(await count()).toBe(before);
    for (let second = 0; second < 5; second++) {
      await page.clock.fastForward(1000);
      expect(await count()).toBe(before + (enabled ? second + 1 : 0));
      await page.clock.runFor(32);
      expect(await count()).toBe(before + (enabled ? second + 1 : 0));
    }
    await page.clock.fastForward(1000);
    expect(await count()).toBe(before + (enabled ? 5 : 0));
    await page.clock.resume();
  });
}

async function decodedClip(page: Page, file: string, directory = 'audio') {
  return page.evaluate(
    async ({ asset, folder }) => {
      const context = new AudioContext();
      const response = await fetch(`/assets/${folder}/${asset}`);
      const buffer = await context.decodeAudioData(await response.arrayBuffer());
      const samples = buffer.getChannelData(0);
      const size = Math.min(samples.length, 44100);
      let sum = 0;
      for (let index = 0; index < size; index++) sum += samples[index] ** 2;
      await context.close();
      return { duration: buffer.duration, rms: Math.sqrt(sum / size) };
    },
    { asset: file, folder: directory }
  );
}

test.describe('Shared click feedback', () => {
  test.use({ hasTouch: true });
  test('general mouse clicks, interface buttons and touch taps play one click each', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await probeAudio(page);
    await page.setViewportSize({ width: 1100, height: 800 });
    await page.goto(new URL('/__scene-tests__?audio', process.env.SKADI_URL).href);
    await expect.poll(() => page.evaluate(() => !!window.__skadiSceneTest)).toBe(true);
    await page.evaluate(() => window.__skadiSceneTest.whenIdle());
    const clip = await decodedClip(page, 'click.mp3');
    expect(clip.rms).toBeGreaterThan(0);
    await page.keyboard.press('Shift');
    expect(await matchingEffects(page, clip)).toHaveLength(0);
    await page.mouse.click(460, 400);
    await expect.poll(async () => (await matchingEffects(page, clip)).length).toBe(1);
    const ui = canvasUi(page);
    await ui.getByRole('button', { name: 'Settings', exact: true }).click();
    await expect.poll(async () => (await matchingEffects(page, clip)).length).toBe(2);
    await ui.getByRole('button', { name: 'Close settings', exact: true }).click();
    await expect.poll(async () => (await matchingEffects(page, clip)).length).toBe(3);
    await page.touchscreen.tap(460, 400);
    await expect.poll(async () => (await matchingEffects(page, clip)).length).toBe(4);
    await page.evaluate(() => window.__skadiSceneTest.whenIdle());
    expect(await matchingEffects(page, clip)).toHaveLength(4);
    expect((await page.evaluate(() => window.__skadiSceneTest.inspect())).actions).toEqual([]);
    await ui.getByRole('button', { name: 'Settings', exact: true }).click();
    await ui.getByRole('button', { name: 'Effects: on', exact: true }).click();
    await ui.getByRole('button', { name: 'Close settings', exact: true }).click();
    const muted = (await matchingEffects(page, clip)).length;
    await page.mouse.click(460, 400);
    await page.touchscreen.tap(460, 400);
    await page.evaluate(() => window.__skadiSceneTest.whenIdle());
    expect(await matchingEffects(page, clip)).toHaveLength(muted);
  });
});

test('opening deal plays the taking sound once per batch for every player', async ({ page }) => {
  test.setTimeout(90_000);
  await probeAudio(page);
  await page.setViewportSize({ width: 1100, height: 800 });
  await page.goto(new URL('/__scene-tests__?audio', process.env.SKADI_URL).href);
  await expect.poll(() => page.evaluate(() => !!window.__skadiSceneTest)).toBe(true);
  await page.evaluate(() => window.__skadiSceneTest.whenIdle());
  const draw = await decodedClip(page, 'draw.mp3');
  await page.keyboard.press('Shift');
  for (const dealer of [0, 1, 2, 3]) {
    const before = (await matchingEffects(page, draw)).length;
    await page.evaluate((seat) => window.__skadiSceneTest.previewDeal(seat), dealer);
    await page.evaluate(() => window.__skadiSceneTest.whenIdle());
    const cues = (await matchingEffects(page, draw)).slice(before);
    const batches = (await page.evaluate(() => window.__skadiSceneTest.dealFrames())).slice(-16);
    expect(cues).toHaveLength(16);
    expect(batches).toHaveLength(16);
    for (let index = 0; index < 16; index++) {
      expect(cues[index].at).toBeLessThanOrEqual(batches[index].at);
      if (index > 0) expect(cues[index].at).toBeGreaterThanOrEqual(batches[index - 1].at);
    }
  }
  const ui = canvasUi(page);
  await ui.getByRole('button', { name: 'Settings', exact: true }).click();
  await ui.getByRole('button', { name: 'Effects: on', exact: true }).click();
  await ui.getByRole('button', { name: 'Close settings', exact: true }).click();
  const muted = (await matchingEffects(page, draw)).length;
  await page.evaluate(() => window.__skadiSceneTest.previewDeal(0));
  await page.evaluate(() => window.__skadiSceneTest.whenIdle());
  expect(await matchingEffects(page, draw)).toHaveLength(muted);
});

test('tile selection plays the prepared clip once per highlight and stays silent during dragging', async ({
  page,
}) => {
  test.setTimeout(60_000);
  await probeAudio(page);
  await page.setViewportSize({ width: 1100, height: 800 });
  await page.goto(new URL('/__scene-tests__?audio', process.env.SKADI_URL).href);
  await expect.poll(() => page.evaluate(() => !!window.__skadiSceneTest)).toBe(true);
  await page.evaluate(() => window.__skadiSceneTest.whenIdle());
  const clip = await decodedClip(page, 'select.mp3');
  expect(clip.rms).toBeGreaterThan(0);
  const points = await page.evaluate(() =>
    Promise.all(
      [4, 8, 40].map((tileId) =>
        window.__skadiSceneTest.pointForTile({ tileId, seat: 0, zone: 'hand' })
      )
    )
  );
  const [first, second, target] = points;
  await page.mouse.move(first.x, first.y);
  await expect.poll(async () => (await matchingEffects(page, clip)).length).toBe(1);
  await page.mouse.move(first.x + 1, first.y);
  expect(await matchingEffects(page, clip)).toHaveLength(1);
  await page.mouse.move(second.x, second.y);
  await expect.poll(async () => (await matchingEffects(page, clip)).length).toBe(2);
  await page.mouse.down();
  await page.mouse.move(target.x, target.y, { steps: 12 });
  expect(await matchingEffects(page, clip)).toHaveLength(2);
  await page.mouse.up();
  await page.evaluate(() => window.__skadiSceneTest.whenIdle());
  expect((await page.evaluate(() => window.__skadiSceneTest.inspect())).actions).toEqual([]);
  const ui = canvasUi(page);
  await ui.getByRole('button', { name: 'Settings', exact: true }).click();
  await ui.getByRole('button', { name: 'Effects: on', exact: true }).click();
  await ui.getByRole('button', { name: 'Close settings', exact: true }).click();
  const muted = (await matchingEffects(page, clip)).length;
  const mutedPoint = await page.evaluate(() =>
    window.__skadiSceneTest.pointForTile({ tileId: 12, seat: 0, zone: 'hand' })
  );
  await page.mouse.move(mutedPoint.x, mutedPoint.y);
  await page.evaluate(() => window.__skadiSceneTest.whenIdle());
  expect(await matchingEffects(page, clip)).toHaveLength(muted);
  await ui.getByRole('button', { name: 'Settings', exact: true }).click();
  await ui.getByRole('button', { name: 'Effects: off', exact: true }).click();
  await ui.getByRole('button', { name: 'Close settings', exact: true }).click();
  await page.mouse.move(first.x, first.y);
  await expect.poll(async () => (await matchingEffects(page, clip)).length).toBe(muted + 1);
});

for (const zen of [false, true]) {
  test(`SKADI-068: first Riichi switches music after the voice, later declarations preserve it and a new round restores game music${zen ? ' in Zen' : ''}`, async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await probeAudio(page);
    if (zen) await page.addInitScript(() => localStorage.setItem('skadi.zenMode', 'true'));
    await page.setViewportSize({ width: 1100, height: 800 });
    await page.goto(new URL('/__scene-tests__?audio', process.env.SKADI_URL).href);
    await expect.poll(() => page.evaluate(() => !!window.__skadiSceneTest)).toBe(true);
    await page.evaluate(() => window.__skadiSceneTest.whenIdle());
    const riichi = await decodedClip(page, 'riichi.mp3');
    const game = await decodedClip(page, 'game.mp3');
    const voice = await decodedClip(page, `${zen ? 'male1' : 'female5'}/riichi.mp3`, 'characters');
    await expect.poll(() => music(page)).toEqual([expect.objectContaining(game)]);
    await page.evaluate(() => window.__skadiSceneTest.declareRiichi(0));
    await expect.poll(() => music(page)).toEqual([expect.objectContaining(riichi)]);
    await page.evaluate(() => window.__skadiSceneTest.whenIdle());
    const declaration = (await matchingEffects(page, voice))[0];
    const track = (await music(page))[0];
    expect(declaration.endedAt).toBeDefined();
    expect(Math.abs(track.at - declaration.endedAt!)).toBeLessThan(100);
    expect(track.initialGain).toBeCloseTo(0.32, 4);
    const previous = await page.evaluate(() => window.__audioEvents.find((event) => event.loop)!);
    expect(previous.stopDelay).toBeCloseTo(0.5, 2);
    const loops = await page.evaluate(
      () => window.__audioEvents.filter((event) => event.loop).length
    );
    await page.evaluate(() => window.__skadiSceneTest.declareRiichi(1));
    await page.evaluate(() => window.__skadiSceneTest.whenIdle());
    expect(await music(page)).toEqual([track]);
    expect(
      await page.evaluate(() => window.__audioEvents.filter((event) => event.loop).length)
    ).toBe(loops);
    await page.evaluate(() => window.__skadiSceneTest.declareWin('ron', 1));
    await expect.poll(() => music(page)).toEqual([]);
    await page.evaluate(() => window.__skadiSceneTest.previewRoundResult('ron', false, true));
    await page.evaluate(() => window.__skadiSceneTest.whenIdle());
    await page.evaluate(() => window.__skadiSceneTest.advanceRoundMetadata());
    await page.evaluate(() => window.__skadiSceneTest.load('round-reset'));
    await expect.poll(() => music(page)).toEqual([expect.objectContaining(game)]);
    await page.evaluate(() => window.__skadiSceneTest.declareRiichi(0));
    await expect.poll(() => music(page)).toEqual([expect.objectContaining(riichi)]);
    const next = (await music(page))[0];
    expect(next.at).toBeGreaterThan(track.at);
    expect(next.initialGain).toBeCloseTo(0.32, 4);
    await page.evaluate(() => window.__skadiSceneTest.whenIdle());
    await page.evaluate(() => window.__skadiSceneTest.previewRoundResult('draw', false, true));
    await expect
      .poll(async () =>
        (await page.evaluate(() => window.__skadiSceneTest.inspect())).tiles.some(
          (tile) => tile.visible && tile.zone === 'reveal'
        )
      )
      .toBe(true);
    expect(await music(page)).toEqual([expect.objectContaining(riichi)]);
    await page.evaluate(() => window.__skadiSceneTest.whenIdle());
    await expect.poll(() => music(page)).toEqual([]);
    await page.evaluate(() => window.__skadiSceneTest.load('initial-deal'));
    await expect.poll(() => music(page)).toEqual([expect.objectContaining(game)]);
  });
}

for (const initial of [
  { music: true, volume: 0.6 },
  { music: false, volume: 0.6 },
  { music: true, volume: 0 },
]) {
  test(`Zen respects saved music ${initial.music ? 'on' : 'off'} at volume ${initial.volume} and prepares enabled music in place`, async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await probeAudio(page);
    await page.addInitScript((settings) => {
      localStorage.setItem('skadi.zenMode', 'true');
      if (!localStorage.getItem('skadi.audio'))
        localStorage.setItem(
          'skadi.audio',
          JSON.stringify({
            music: settings.music,
            musicVolume: settings.volume,
            effects: true,
            voices: true,
          })
        );
    }, initial);
    const downloads: string[] = [];
    page.on('request', (request) => {
      if (
        request.resourceType() === 'fetch' &&
        /^\/assets\/(?:audio\/)?(?:lobby|game|riichi)(?:-[^/]+)?\.mp3$/.test(
          new URL(request.url()).pathname
        )
      )
        downloads.push(request.url());
    });
    await page.goto(new URL('/screen-preview?embedded=1&screen=home', process.env.SKADI_URL).href);
    await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true', {
      timeout: 30_000,
    });
    const ui = canvasUi(page);
    await ui.getByRole('button', { name: 'Settings', exact: true }).click();
    const slider = ui.getByRole('slider', { name: 'Music volume', exact: true });
    const audible = initial.music && initial.volume > 0;
    if (audible) await expect.poll(async () => (await music(page)).length).toBe(1);
    else {
      expect(await music(page)).toEqual([]);
      expect(downloads).toEqual([]);
    }
    if (!initial.music) {
      await expect(slider).toBeDisabled();
      await ui.getByRole('button', { name: 'Music: off', exact: true }).click();
    }
    await expect(slider).toBeEnabled();
    const bounds = await slider.boundingBox();
    await page.mouse.click(bounds.x + bounds.width * 0.25, bounds.y + bounds.height / 2);
    await expect.poll(async () => (await music(page)).length).toBe(1);
    expect((await music(page))[0].state).toBe('running');
    await ui.getByRole('button', { name: 'Music: on', exact: true }).click();
    await expect.poll(() => music(page)).toEqual([]);
    const count = downloads.length;
    await page.reload();
    await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true', {
      timeout: 30_000,
    });
    await ui.getByRole('button', { name: 'Settings', exact: true }).click();
    await expect(ui.getByRole('button', { name: 'Music: off', exact: true })).toBeEnabled();
    await expect(slider).toBeDisabled();
    expect(await music(page)).toEqual([]);
    expect(downloads).toHaveLength(count);
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('skadi.audio')!));
    expect(saved.music).toBe(false);
    expect(saved.musicVolume).toBeCloseTo(0.25, 1);
    await ui.getByRole('button', { name: 'Music: off', exact: true }).click();
    await expect.poll(async () => (await music(page)).length).toBe(1);
  });
}

test.describe('Permitted music autoplay', () => {
  test('SKADI-068: saved-login main screen starts lobby music after reload without new input', async ({
    page,
    request,
  }) => {
    test.setTimeout(60_000);
    await probeAudio(page);
    await page.setViewportSize({ width: 1100, height: 800 });
    const [person] = await createTestAccounts(request, 1);
    await page.goto(process.env.SKADI_URL!);
    await chooseLogin(page);
    await authUi(page).getByLabel('Email', { exact: true }).fill(person.email);
    await authUi(page).getByLabel('Password', { exact: true }).fill(person.password);
    await authUi(page).getByRole('button', { name: 'Log in', exact: true }).click();
    await expect(
      canvasUi(page).getByRole('button', { name: 'Common lobby', exact: true })
    ).toBeVisible();
    await page.reload();
    await expect(
      canvasUi(page).getByRole('button', { name: 'Common lobby', exact: true })
    ).toBeVisible();
    const expected = await decodedClip(page, 'lobby.mp3');
    await expect
      .poll(() => music(page))
      .toEqual([
        expect.objectContaining({ ...expected, loop: true, active: true, state: 'running' }),
      ]);
    await canvasUi(page).getByRole('button', { name: 'Common lobby', exact: true }).click();
    expect(
      await page.evaluate(() => window.__audioEvents.filter((event) => event.loop))
    ).toHaveLength(1);
  });
});

test('SKADI-068: lobby and practice music fade between screens and saved canvas mute controls work', async ({
  page,
  request,
}) => {
  test.setTimeout(90_000);
  await probeAudio(page);
  await page.setViewportSize({ width: 1100, height: 800 });
  const [person] = await createTestAccounts(request, 1);
  await page.goto(process.env.SKADI_URL!);
  const lobbyDuration = Math.round((await decodedClip(page, 'lobby.mp3')).duration);
  const gameDuration = Math.round((await decodedClip(page, 'game.mp3')).duration);
  const riichiDuration = Math.round((await decodedClip(page, 'riichi.mp3')).duration);
  await chooseLogin(page);
  await authUi(page).getByLabel('Email', { exact: true }).fill(person.email);
  await expect
    .poll(async () => (await music(page)).map((event) => Math.round(event.duration)))
    .toEqual([lobbyDuration]);
  await authUi(page).getByLabel('Password', { exact: true }).fill(person.password);
  await authUi(page).getByRole('button', { name: 'Log in', exact: true }).click();
  await expect
    .poll(async () => (await music(page)).map((event) => Math.round(event.duration)))
    .toEqual([lobbyDuration]);
  expect((await music(page))[0].rms).toBeGreaterThan(0.001);
  expect((await music(page))[0].state).toBe('running');
  await canvasUi(page).getByRole('button', { name: 'Common lobby', exact: true }).click();
  expect(
    await page.evaluate(() => window.__audioEvents.filter((event) => event.loop))
  ).toHaveLength(1);
  await canvasUi(page).getByRole('button', { name: 'Play with AI', exact: true }).click();
  await expect(
    canvasUi(page).getByRole('button', { name: 'Ready to play', exact: true })
  ).toBeVisible({ timeout: 20_000 });
  await expect.poll(() => music(page)).toEqual([]);
  await canvasUi(page).getByRole('button', { name: 'Ready to play', exact: true }).click();
  await expect
    .poll(async () => (await music(page)).map((event) => Math.round(event.duration)), {
      timeout: 20_000,
    })
    .toEqual([gameDuration]);
  await canvasUi(page).getByRole('button', { name: 'Settings', exact: true }).click();
  await canvasUi(page).getByRole('button', { name: 'Effects: on', exact: true }).click();
  await canvasUi(page).getByRole('button', { name: 'Music: on', exact: true }).click();
  await expect.poll(() => music(page)).toEqual([]);
  await page.reload();
  // The menu and the resumed table both have a Settings button.
  await expect(page.locator('.gameTable canvas')).toBeVisible({ timeout: 30_000 });
  await expect(canvasUi(page).getByRole('status', { name: 'Loading…', exact: true })).toBeHidden({
    timeout: 30_000,
  });
  await canvasUi(page).getByRole('button', { name: 'Settings', exact: true }).click();
  await expect(canvasUi(page).getByRole('button', { name: 'Music: off', exact: true })).toBeVisible(
    { timeout: 20_000 }
  );
  await expect(
    canvasUi(page).getByRole('button', { name: 'Effects: off', exact: true })
  ).toBeVisible();
  await expect(
    canvasUi(page).getByRole('slider', { name: 'Character voices volume', exact: true })
  ).toBeEnabled();
  await canvasUi(page).getByRole('button', { name: 'Music: off', exact: true }).click();
  await expect(async () => {
    // A bot can declare Riichi while the saved mute preference is being checked.
    const hasRiichi = await page
      .locator('.applicationCanvas')
      .evaluate((canvas: any) => canvas.skadiState().currentRound.riichi.some(Boolean));
    expect((await music(page)).map((event) => Math.round(event.duration))).toEqual([
      hasRiichi ? riichiDuration : gameDuration,
    ]);
  }).toPass({ timeout: 20_000 });
  await page.screenshot({ path: 'test-results/skadi-audio-controls.png' });
});

test('SKADI-068: actual tile and action sounds play once and round results stop music until the next deal', async ({
  page,
}) => {
  test.setTimeout(90_000);
  await probeAudio(page);
  await page.setViewportSize({ width: 1100, height: 800 });
  await page.goto(new URL('/__scene-tests__?audio', process.env.SKADI_URL).href);
  await expect.poll(() => page.evaluate(() => !!window.__skadiSceneTest)).toBe(true);
  await page.evaluate(() => window.__skadiSceneTest.whenIdle());
  expect(await effects(page)).toEqual([]);
  const tileClip = await decodedClip(page, 'tile.mp3');
  const tileDuration = Math.round(tileClip.duration * 1000);
  const meldClip = await decodedClip(page, 'meld.mp3');
  const drawClip = await decodedClip(page, 'draw.mp3');
  const actionClip = await decodedClip(page, 'action.mp3');
  const gameDuration = Math.round((await decodedClip(page, 'game.mp3')).duration);
  await page.keyboard.press('Shift');
  await expect
    .poll(async () => (await music(page)).map((event) => Math.round(event.duration)))
    .toEqual([gameDuration]);
  await page.evaluate(() => window.__skadiSceneTest.enableBotReplies());
  await clickSceneTile(page, 0);
  await page.evaluate(() => window.__skadiSceneTest.whenIdle());
  const turns = await effects(page);
  expect(turns.filter((duration) => duration === tileDuration)).toHaveLength(4);
  expect(await matchingEffects(page, drawClip)).toHaveLength(4);
  const landings = await matchingEffects(page, tileClip);
  const draws = await matchingEffects(page, drawClip);
  for (const [index, draw] of draws.entries()) {
    expect(draw.at - landings[index].at).toBeGreaterThanOrEqual(399);
    if (index < 3) expect(draw.at).toBeLessThan(landings[index + 1].at);
  }

  await page.evaluate(() => window.__skadiSceneTest.offerMelds());
  await page.evaluate(() => window.__skadiSceneTest.whenIdle());
  expect(await matchingEffects(page, actionClip)).toHaveLength(1);
  await page.evaluate(() => window.__skadiSceneTest.offerMelds());
  await page.evaluate(() => window.__skadiSceneTest.whenIdle());
  expect(await matchingEffects(page, actionClip)).toHaveLength(1);

  await page.evaluate(() => window.__skadiSceneTest.load('after-discard'));
  await page.evaluate(() =>
    window.__skadiSceneTest.declareMeld(1, {
      type: 'pon',
      tileIds: [0, 1, 2],
      takenId: 0,
      takenFrom: 101,
    })
  );
  await page.evaluate(() => window.__skadiSceneTest.whenIdle());
  expect(await matchingEffects(page, meldClip)).toHaveLength(1);
  await page.evaluate(() => window.__skadiSceneTest.previewRoundResult('draw'));
  await page.evaluate(() => window.__skadiSceneTest.whenIdle());
  await expect.poll(() => music(page)).toEqual([]);
  await canvasUi(page).getByRole('button', { name: 'Settings', exact: true }).click();
  await expect(
    canvasUi(page).getByRole('button', { name: 'Music: on', exact: true })
  ).toBeVisible();
  await page.keyboard.press('Escape');
  await page.evaluate(() => window.__skadiSceneTest.load('round-reset'));
  await page.evaluate(() => window.__skadiSceneTest.whenIdle());
  await expect
    .poll(async () => (await music(page)).map((event) => Math.round(event.duration)))
    .toEqual([gameDuration]);
  const events = await page.evaluate(() => window.__audioEvents);
  expect(events.every((event) => event.rms > 0 && event.state === 'running')).toBe(true);
});

test('SKADI-068: discards play the tile or dora MP3 according to current indicators', async ({
  page,
}) => {
  test.setTimeout(60_000);
  await probeAudio(page);
  await page.setViewportSize({ width: 1100, height: 800 });
  await page.goto(new URL('/__scene-tests__?audio', process.env.SKADI_URL).href);
  await expect.poll(() => page.evaluate(() => !!window.__skadiSceneTest)).toBe(true);
  await page.evaluate(() => window.__skadiSceneTest.whenIdle());
  const normal = await decodedClip(page, 'tile.mp3');
  const selection = await decodedClip(page, 'select.mp3');
  const click = await decodedClip(page, 'click.mp3');
  const dora = await decodedClip(page, 'dora.mp3');
  expect(dora).not.toEqual(normal);
  await page.keyboard.press('Shift');
  await expect.poll(async () => (await music(page)).length).toBe(1);
  for (const indicators of [[0], [4]]) {
    await page.evaluate(() => window.__skadiSceneTest.load('initial-deal'));
    await page.evaluate((values) => window.__skadiSceneTest.previewDora(values), indicators);
    await page.evaluate(() => window.__skadiSceneTest.whenIdle());
    await page.mouse.move(0, 0);
    await page.evaluate(() => window.__skadiSceneTest.whenIdle());
    const before = (await effects(page)).length;
    await clickSceneTile(page, 4);
    await page.evaluate(() => window.__skadiSceneTest.whenIdle());
    const played = await page.evaluate(
      (offset) => window.__audioEvents.filter((event) => !event.loop).slice(offset),
      before
    );
    expect(played).toEqual([
      expect.objectContaining({ ...selection, loop: false, state: 'running' }),
      expect.objectContaining({ ...click, loop: false, state: 'running' }),
      expect.objectContaining({
        ...(indicators[0] === 0 ? dora : normal),
        loop: false,
        state: 'running',
      }),
    ]);
  }
});

test('SKADI-068: winning hands play win.mp3 once when opening, while draws remain silent', async ({
  page,
}) => {
  test.setTimeout(90_000);
  await probeAudio(page);
  await page.setViewportSize({ width: 1100, height: 800 });
  await page.goto(new URL('/__scene-tests__?audio', process.env.SKADI_URL).href);
  await expect.poll(() => page.evaluate(() => !!window.__skadiSceneTest)).toBe(true);
  await page.evaluate(() => window.__skadiSceneTest.whenIdle());
  const expected = await decodedClip(page, 'win.mp3');
  const wins = () =>
    page.evaluate(
      (clip) =>
        window.__audioEvents.filter(
          (event) => !event.loop && event.duration === clip.duration && event.rms === clip.rms
        ),
      expected
    );
  await page.keyboard.press('Shift');
  await expect.poll(async () => (await music(page)).length).toBe(1);
  for (const [type, multipleRon] of [
    ['ron', false],
    ['tsumo', false],
    ['ron', true],
    ['draw', false],
    ['abortiveDraw', false],
  ] as const) {
    await page.evaluate(() => window.__skadiSceneTest.load('initial-deal'));
    await page.evaluate(() => window.__skadiSceneTest.whenIdle());
    const before = (await wins()).length;
    await page.evaluate(
      (result) => window.__skadiSceneTest.previewRoundResult(result.type, result.multipleRon, true),
      { type, multipleRon }
    );
    const count = before + (type === 'ron' || type === 'tsumo' ? 1 : 0);
    if (count > before) {
      await expect.poll(async () => (await wins()).length).toBe(count);
      expect((await page.evaluate(() => window.__skadiSceneTest.roundResults())).visible).toBe(
        false
      );
      expect(
        (await page.evaluate(() => window.__skadiSceneTest.inspect())).tiles.some(
          (tile) => tile.visible && tile.zone === 'reveal'
        )
      ).toBe(true);
      expect((await wins()).at(-1)).toMatchObject({ state: 'running', ...expected });
      await expect.poll(() => music(page)).toEqual([]);
    }
    await page.evaluate(() => window.__skadiSceneTest.whenIdle());
    expect(await wins()).toHaveLength(count);
    await page.evaluate(
      (result) => window.__skadiSceneTest.previewRoundResult(result.type, result.multipleRon, true),
      { type, multipleRon }
    );
    await page.evaluate(() => window.__skadiSceneTest.whenIdle());
    expect(await wins()).toHaveLength(count);
  }
});

for (const type of ['ron', 'tsumo'] as const) {
  test(`SKADI-068: ${type} declaration fades music over 500 ms and keeps it off until the next deal`, async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await probeAudio(page);
    await page.setViewportSize({ width: 1100, height: 800 });
    await page.goto(new URL('/__scene-tests__?audio', process.env.SKADI_URL).href);
    await expect.poll(() => page.evaluate(() => !!window.__skadiSceneTest)).toBe(true);
    await page.evaluate(() => window.__skadiSceneTest.whenIdle());
    const win = await decodedClip(page, 'win.mp3');
    await expect.poll(async () => (await music(page)).length).toBe(1);
    await page.evaluate(
      (action) => window.__skadiSceneTest.declareWin(action, action === 'ron' ? 1 : 0),
      type
    );
    await expect.poll(() => music(page)).toEqual([]);
    const faded = await page.evaluate(() =>
      window.__audioEvents.filter((event) => event.loop).at(-1)!
    );
    expect(faded.stopDelay).toBeCloseTo(0.5, 2);
    await page.evaluate(() => window.__skadiSceneTest.whenIdle());
    // The real ingress timer clears the declaration; music must stay stopped.
    expect(await music(page)).toEqual([]);
    const startedLoops = await page.evaluate(
      () => window.__audioEvents.filter((event) => event.loop).length
    );
    await page.evaluate(
      (action) => window.__skadiSceneTest.previewRoundResult(action, false, true),
      type
    );
    await expect.poll(async () => (await matchingEffects(page, win)).length).toBe(1);
    expect(await music(page)).toEqual([]);
    expect((await page.evaluate(() => window.__skadiSceneTest.roundResults())).visible).toBe(false);
    await page.evaluate(() => window.__skadiSceneTest.whenIdle());
    expect(await music(page)).toEqual([]);
    expect(
      await page.evaluate(() => window.__audioEvents.filter((event) => event.loop).length)
    ).toBe(startedLoops);
    // Live results already carry the next deal's round/honba, unlike a plain fixture load.
    await page.evaluate(() => window.__skadiSceneTest.advanceRoundMetadata());
    await page.evaluate(() => window.__skadiSceneTest.whenIdle());
    expect(await music(page)).toEqual([]);
    await page.evaluate(() => window.__skadiSceneTest.load('round-reset'));
    await expect.poll(async () => (await music(page)).length).toBe(1);
    expect(
      await page.evaluate(() => window.__audioEvents.filter((event) => event.loop).length)
    ).toBe(startedLoops + 1);
  });
}

test('SKADI-068: declaration portraits play the selected character voice once at every seat', async ({
  page,
}) => {
  test.setTimeout(90_000);
  await probeAudio(page);
  await page.setViewportSize({ width: 1100, height: 800 });
  await page.goto(new URL('/__scene-tests__?audio', process.env.SKADI_URL).href);
  await expect.poll(() => page.evaluate(() => !!window.__skadiSceneTest)).toBe(true);
  await page.evaluate(() => window.__skadiSceneTest.whenIdle());
  const declarations = ['chi', 'pon', 'kan', 'ron', 'riichi', 'tsumo'] as const;
  // Decode the bundled recordings separately so playback is checked against the
  // actual selected character's audio, including a late profile update.
  const expected = await page.evaluate(async (voiceTypes) => {
    const context = new AudioContext();
    const entries = await Promise.all(
      ['female5', 'charbot', 'male4'].flatMap((character) =>
        voiceTypes.map(async (declaration) => {
          const response = await fetch(`/assets/characters/${character}/${declaration}.mp3`);
          const buffer = await context.decodeAudioData(await response.arrayBuffer());
          const samples = buffer.getChannelData(0);
          const size = Math.min(samples.length, 44100);
          let sum = 0;
          for (let index = 0; index < size; index++) sum += samples[index] ** 2;
          return [
            `${character}/${declaration}`,
            { duration: buffer.duration, rms: Math.sqrt(sum / size) },
          ] as const;
        })
      )
    );
    await context.close();
    return Object.fromEntries(entries);
  }, declarations);
  await page.keyboard.press('Shift');
  await expect.poll(async () => (await music(page)).length).toBe(1);

  async function declare(
    actor: 'self' | 'shimocha' | 'toimen' | 'kamicha',
    declaration: (typeof declarations)[number],
    character: string,
    volume = 1
  ) {
    const before = (await effects(page)).length;
    await page.evaluate(
      (entry) => window.__skadiSceneTest.previewHud(entry.actor, entry.declaration),
      { actor, declaration }
    );
    await expect
      .poll(() => page.evaluate(() => window.__audioEvents.filter((event) => !event.loop).length))
      .toBe(before + 1);
    const voice = await page.evaluate(() =>
      window.__audioEvents.filter((event) => !event.loop).at(-1)!
    );
    expect(voice).toMatchObject({
      ...expected[`${character}/${declaration}`],
      state: 'running',
      loop: false,
    });
    expect(voice.initialGain).toBeCloseTo(volume * 0.65, 5);
    await expect
      .poll(() => page.evaluate(() => window.__skadiSceneTest.announcements()))
      .toEqual([expect.objectContaining({ actor, character, portraitLoaded: true })]);
    await page.evaluate(
      (entry) => window.__skadiSceneTest.previewHud(entry.actor, entry.declaration),
      { actor, declaration }
    );
    await page.evaluate(() => window.__skadiSceneTest.whenIdle());
    expect(await effects(page)).toHaveLength(before + 1);
  }

  for (const declaration of declarations) await declare('self', declaration, 'female5');
  for (const actor of ['shimocha', 'toimen', 'kamicha'] as const)
    await declare(actor, 'pon', 'charbot');
  const ui = canvasUi(page);
  await ui.getByRole('button', { name: 'Settings', exact: true }).click();
  const volume = await ui
    .getByRole('slider', { name: 'Character voices volume', exact: true })
    .boundingBox();
  await page.mouse.click(volume.x + volume.width / 2, volume.y + volume.height / 2);
  await ui.getByRole('button', { name: 'Close settings', exact: true }).click();
  await page.evaluate(() => window.__skadiSceneTest.previewCharacter('male4'));
  await expect
    .poll(() => page.evaluate(() => window.__skadiSceneTest.characterAssignments()))
    .toContainEqual({ actor: 'self', character: 'male4' });
  await declare('self', 'tsumo', 'male4', 0.5);
});

test('SKADI-068: consistent settings gear saves volume levels across menus, games and results', async ({
  page,
}) => {
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 1280, height: 768 });
  const ui = canvasUi(page);
  const settings = ui.getByRole('button', { name: 'Settings', exact: true });
  const checkGear = async () => {
    await expect(settings).toBeVisible({ timeout: 30_000 });
    await expect(settings).toBeEnabled({ timeout: 30_000 });
    await expect.poll(async () => (await settings.boundingBox())?.width).toBe(72);
    const bounds = await settings.boundingBox();
    expect(bounds.height).toBe(72);
    expect(bounds.x).toBe(1190);
    const controls = await ui.all();
    expect(
      controls.some((control) => control.name === 'game-settings-icon' && control.visible)
    ).toBe(true);
    expect(controls.some((control) => control.name === 'game-settings-label')).toBe(false);
  };
  await page.goto(process.env.SKADI_URL!);
  await expect(authUi(page).getByTestId('forseti-login-continue')).toBeVisible();
  await expect(settings).toBeHidden();
  await page.goto(new URL('/screen-preview?embedded=1&screen=home', process.env.SKADI_URL).href);
  await checkGear();
  const lobby = ui.getByRole('button', { name: 'Common lobby', exact: true });
  const lobbyPosition = await lobby.boundingBox();
  await settings.click();
  await expect(ui.getByText('Game settings', { exact: true })).toBeVisible();
  const closeBounds = await ui
    .getByRole('button', { name: 'Close settings', exact: true })
    .boundingBox();
  expect(closeBounds.width).toBe(72);
  expect(closeBounds.height).toBe(72);
  await expect(ui.getByRole('button', { name: 'Customization', exact: true })).toBeHidden();
  await page.mouse.click(
    lobbyPosition.x + lobbyPosition.width / 2,
    lobbyPosition.y + lobbyPosition.height / 2
  );
  await expect(ui.getByText('Game settings', { exact: true })).toBeVisible();
  expect(await page.evaluate(() => window.__skadiUi.state().screen)).toBe('home');
  await page.keyboard.press('Escape');
  await expect(lobby).toBeVisible();
  // Allow for the harness's 48px header to keep the same 1280 × 768 canvas.
  await page.setViewportSize({ width: 1280, height: 816 });
  await page.goto(new URL('/__scene-tests__?audio', process.env.SKADI_URL).href);
  await checkGear();
  await settings.click();
  for (const [channel, fraction] of [
    ['Music', 0.25],
    ['Effects', 0.75],
    ['Character voices', 0.5],
  ] as const) {
    const slider = ui.getByRole('slider', { name: channel + ' volume', exact: true });
    await expect(slider).toBeVisible();
    const off = ui.getByRole('button', { name: channel + ': off', exact: true });
    if (await off.isVisible()) await off.click();
    await expect(slider).toBeEnabled();
    const bounds = await slider.boundingBox();
    const toggle = ui.getByRole('button', { name: channel + ': on', exact: true });
    await expect(toggle).toBeVisible();
    const button = await toggle.boundingBox();
    expect(bounds.y).toBe(button.y);
    expect(bounds.x).toBeGreaterThan(button.x + button.width);
    await page.mouse.click(bounds.x + bounds.width * fraction, bounds.y + bounds.height / 2);
    await toggle.click();
    await expect(slider).toBeDisabled();
    await page.mouse.click(bounds.x + bounds.width * 0.95, bounds.y + bounds.height / 2);
    await off.click();
    await expect(slider).toBeEnabled();
  }
  await ui.getByRole('button', { name: 'Effects: on', exact: true }).click();
  const preferences = await page.evaluate(() => JSON.parse(localStorage.getItem('skadi.audio')!));
  expect(preferences.music).toBe(true);
  expect(preferences.effects).toBe(false);
  expect(preferences.musicVolume).toBeGreaterThan(0.1);
  expect(preferences.musicVolume).toBeLessThan(0.4);
  expect(preferences.effectsVolume).toBeGreaterThan(0.6);
  expect(preferences.effectsVolume).toBeLessThan(0.9);
  expect(preferences.voices).toBe(true);
  expect(preferences.voicesVolume).toBeCloseTo(0.5, 1);
  await page.keyboard.press('Escape');
  await expect(ui.getByRole('slider', { name: 'Music volume', exact: true })).toBeHidden();
  await page.evaluate(() => window.__skadiSceneTest.previewRoundResult('draw'));
  await page.evaluate(() => window.__skadiSceneTest.whenIdle());
  await checkGear();
  await settings.click();
  await expect(ui.getByRole('slider', { name: 'Music volume', exact: true })).toBeVisible();
  await ui.getByRole('button', { name: 'Close settings', exact: true }).click();
  await page.reload();
  await checkGear();
  await settings.click();
  await expect(ui.getByRole('button', { name: 'Effects: off', exact: true })).toBeVisible();
  await expect(ui.getByRole('slider', { name: 'Effects volume', exact: true })).toBeDisabled();
  await expect(
    ui.getByRole('slider', { name: 'Character voices volume', exact: true })
  ).toBeEnabled();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('skadi.audio')!))).toEqual(
    preferences
  );
});
