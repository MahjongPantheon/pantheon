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
import { OnlineCharacterCollection } from '../../Common/tsclients/proto/frey.pb';
import { canvasUi, expect } from './utils/skadi-canvas';
import { clickInterface, interfaceControls, interfaceScreen } from './utils/skadi-interface';
import { advanceSkadiTime, pauseSkadiTime } from './utils/skadi-clock';
import { finishWinnerAnimations } from './utils/skadi-results';

type Bounds = { x: number; y: number; width: number; height: number };

test('all regular and bond AVIF portraits match their framing and have 200px avatars', async ({
  page,
  request,
}) => {
  const app = await request.get(process.env.SKADI_URL!);
  await expect(app).toBeOK();
  test.skip(!(await app.text()).includes('/@vite/client'), 'Requires development artwork');
  await page.goto(process.env.SKADI_URL!);
  await expect
    .poll(() => page.evaluate(() => window.__skadiUi?.state().screen), { timeout: 30_000 })
    .toBe('login');
  await interfaceScreen(page, 'login');
  const portraits = await page.evaluate(async () => {
    const modulePath = '/app/gui/overlay/characters/portraitFraming.ts';
    const { portraitFraming, characterFraming, portraitLayout } = await import(modulePath);
    const humans = Object.keys(portraitFraming);
    const characters = [...humans, ...humans.map((id) => id + '_bond'), 'charbot'];
    return Promise.all(
      characters.map(async (id) => {
        const image = new Image();
        image.src = '/assets/characters/' + id + '.avif';
        await image.decode();
        const avatar = new Image();
        avatar.src = '/assets/characters/' + id + 'Avatar.avif';
        await avatar.decode();
        const framing = characterFraming(id);
        const layout = portraitLayout(id, 1280, 768);
        return {
          id,
          actual: { width: image.naturalWidth, height: image.naturalHeight },
          expected: { width: framing.width, height: framing.height },
          avatar: { width: avatar.naturalWidth, height: avatar.naturalHeight },
          faceSize: (framing.headSize * layout.width) / image.naturalWidth,
          faceCenter: layout.left + (framing.headCenter * layout.width) / image.naturalWidth,
          headTop: layout.top + ((framing.headTop ?? 0) * layout.width) / image.naturalWidth,
        };
      })
    );
  });
  expect(portraits).toHaveLength(37);
  for (const portrait of portraits) {
    expect(portrait.actual, portrait.id).toEqual(portrait.expected);
    expect(portrait.avatar, portrait.id).toEqual({ width: 200, height: 200 });
    expect(portrait.faceSize, portrait.id).toBeCloseTo(768 * 0.19 * 1.25);
    expect(portrait.faceCenter, portrait.id).toBeCloseTo(960);
    expect(portrait.headTop, portrait.id).toBeCloseTo(768 * 0.1);
  }
});

async function relativeBounds(page: Page, bounds: Bounds) {
  const canvas = (await page.locator('.applicationCanvas').boundingBox())!;
  return {
    x: (bounds.x - canvas.x) / canvas.width,
    y: (bounds.y - canvas.y) / canvas.height,
    width: bounds.width / canvas.width,
    height: bounds.height / canvas.height,
  };
}

for (const character of ['female1', 'female2_bond', 'male2']) {
  test(`SKADI-106: ${character} keeps menu scale and is centered beside the results scores`, async ({
    page,
    request,
  }, info) => {
    test.setTimeout(120_000);
    await page.clock.install();
    const app = await request.get(process.env.SKADI_URL!);
    await expect(app).toBeOK();
    test.skip(!(await app.text()).includes('/@vite/client'), 'Requires development GUI inspection');
    const [person] = await createTestAccounts(request, 1);
    const base = character.replace('_bond', '');
    const collection = OnlineCharacterCollection.initialize({
      characters: [{ id: base }],
      ownedCharacterIds: [base],
      selectedCharacterId: base,
      unlockedBondCharacterIds: character.endsWith('_bond') ? [base] : [],
      activeBondCharacterIds: character.endsWith('_bond') ? [base] : [],
    });
    await page.route('**/common.Frey/GetOnlineCharacters', (route) =>
      route.fulfill({
        contentType: 'application/protobuf',
        body: Buffer.from(OnlineCharacterCollection.encode(collection)),
      })
    );
    await page.setViewportSize({ width: 960, height: 720 });
    await page.goto(process.env.SKADI_URL!);
    await expect
      .poll(() => page.evaluate(() => window.__skadiUi?.state().screen), { timeout: 30_000 })
      .toBe('login');
    await interfaceScreen(page, 'login');
    await chooseLogin(page);
    await authUi(page).getByLabel('Email', { exact: true }).fill(person.email);
    await authUi(page).getByLabel('Password', { exact: true }).fill(person.password);
    await clickInterface(page, 'login-submit');
    await interfaceScreen(page, 'home');
    const portraitBounds = async () => {
      await expect
        .poll(async () => {
          const portrait = (await interfaceControls(page)).find(
            (control) => control.name === 'menu-portrait'
          );
          return (
            portrait?.metadata?.characterId === character &&
            portrait.alpha === 1 &&
            portrait.naturalWidth! > 0 &&
            Object.values(portrait.bounds).every(Number.isFinite)
          );
        })
        .toBe(true);
      return relativeBounds(
        page,
        (await interfaceControls(page)).find((control) => control.name === 'menu-portrait')!.bounds
      );
    };
    const home = await portraitBounds();
    await clickInterface(page, 'characters-open');
    await interfaceScreen(page, 'characters');
    const selection = await portraitBounds();
    await page.screenshot({ path: info.outputPath('characters.png') });
    await clickInterface(page, 'menu-back');
    await interfaceScreen(page, 'home');
    await clickInterface(page, 'common-lobby');
    await interfaceScreen(page, 'lobby');
    const lobby = await portraitBounds();
    for (const key of ['x', 'y', 'width', 'height'] as const) {
      expect(selection[key], key).toBeCloseTo(home[key], 4);
      expect(lobby[key], key).toBeCloseTo(home[key], 4);
    }
    await page.screenshot({ path: info.outputPath('lobby.png') });
    await page.goto(new URL('/__scene-tests__', process.env.SKADI_URL).toString());
    await expect.poll(() => page.evaluate(() => !!window.__skadiSceneTest)).toBe(true);
    await page.evaluate(() => window.__skadiSceneTest.whenIdle());
    await page.evaluate((id) => window.__skadiSceneTest.previewCharacter(id), character);
    await pauseSkadiTime(page);
    await page.evaluate(() => window.__skadiSceneTest.previewRoundResult('ron', false, true));
    await finishWinnerAnimations(page);
    await expect
      .poll(
        async () => {
          await advanceSkadiTime(page, 100);
          const shown = await page.evaluate(() => window.__skadiSceneTest.roundResults());
          return {
            visible: shown.visible,
            portrait: shown.portrait,
            revealed: shown.yaku.rows.length > 0 && shown.yaku.rows.every((alpha) => alpha === 1),
          };
        },
        { intervals: [0] }
      )
      .toMatchObject({
        visible: true,
        portrait: expect.stringContaining(character + '.'),
        revealed: true,
      });
    for (const viewport of [
      { width: 960, height: 720 },
      { width: 640, height: 480 },
    ]) {
      await page.setViewportSize(viewport);
      // ResizeObserver is not driven by Playwright's paused animation clock.
      await expect
        .poll(() =>
          page.locator('.applicationCanvas').evaluate((canvas: HTMLCanvasElement) => {
            const rect = canvas.getBoundingClientRect();
            return (
              canvas.width === Math.round(rect.width * devicePixelRatio) &&
              canvas.height === Math.round(rect.height * devicePixelRatio)
            );
          })
        )
        .toBe(true);
      await page.clock.runFor(200);
      await expect
        .poll(async () => {
          await page.clock.runFor(100);
          const portrait = (await canvasUi(page).all()).find(
            (control) => control.name === 'round-results-character'
          );
          return (
            !!portrait?.visible &&
            portrait.bounds.width > 0 &&
            portrait.bounds.height > 0 &&
            Object.values(portrait.bounds).every(Number.isFinite)
          );
        })
        .toBe(true);
      const controls = await canvasUi(page).all();
      const portrait = controls.find((control) => control.name === 'round-results-character')!;
      const results = await relativeBounds(page, portrait.bounds);
      for (const key of ['y', 'width', 'height'] as const)
        expect(
          Math.abs(results[key] - lobby[key]),
          JSON.stringify({ key, results, lobby })
        ).toBeLessThan(0.003);
      const backing = controls.find(
        (control) => control.name === 'round-results-score-background'
      )!;
      const yaku = controls.find((control) => control.name === 'round-results-yaku')!;
      expect(backing.bounds.x).toBeLessThan(yaku.bounds.x);
      expect(backing.bounds.x + backing.bounds.width).toBeGreaterThan(
        yaku.bounds.x + yaku.bounds.width
      );
      expect(controls.indexOf(portrait)).toBeLessThan(controls.indexOf(backing));
      expect(controls.indexOf(backing)).toBeLessThan(controls.indexOf(yaku));
      const backingBounds = await relativeBounds(page, backing.bounds);
      const freeCenter = (backingBounds.x + backingBounds.width + 1) / 2;
      expect(Math.abs(results.x + results.width / 2 - freeCenter)).toBeLessThan(0.003);
      const nameplate = controls.find(
        (control) => control.name === 'round-results-winner-nameplate'
      )!;
      const nameBounds = await relativeBounds(page, nameplate.bounds);
      expect(Math.abs(nameBounds.x + nameBounds.width / 2 - freeCenter)).toBeLessThan(0.003);
      const countdown = controls.find((control) => control.name === 'round-results-countdown')!;
      const countdownBounds = await relativeBounds(page, countdown.bounds);
      expect(countdown.visible).toBe(true);
      expect(countdown.text).toMatch(/^Confirm in \d+s · Winning hand 1 of 1$/);
      expect(countdownBounds.x).toBeLessThan(0.1);
      expect(countdownBounds.y).toBeGreaterThan(0.9);
      const confirm = controls.find((control) => control.name === 'hud-confirm')!;
      expect(countdown.bounds.x + countdown.bounds.width).toBeLessThan(confirm.bounds.x);
      await page.screenshot({ path: info.outputPath(`results-${viewport.width}.png`) });
    }
    await page.clock.resume();
  });
}
