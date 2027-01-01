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
import { type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { canvasUi, expect } from './utils/skadi-canvas';
import {
  authUi,
  chooseLogin,
  createReturningSkadiAccounts as createTestAccounts,
} from './utils/skadi-auth';
import { clickInterface, interfaceScreen } from './utils/skadi-interface';

test.use({ viewport: { width: 1280, height: 816 } });
test.setTimeout(90000);

const preferences = {
  tileBack: 'ember',
  riichiStick: 'wand',
};
const economyControls = ['ticket-SILVER', 'ticket-GOLD', 'coin-count', 'gem-count'];

async function seed(page: Page, zenEnabled: boolean) {
  await page.addInitScript(
    ({ preferences: savedPreferences, zen: enabled }) => {
      localStorage.setItem('skadi.cosmetics', JSON.stringify(savedPreferences));
      localStorage.setItem(
        'skadi.audio',
        JSON.stringify({ music: true, effects: true, musicVolume: 0.6, effectsVolume: 0.8 })
      );
      if (localStorage.getItem('skadi.zenMode') === null)
        localStorage.setItem('skadi.zenMode', String(enabled));
    },
    { preferences, zen: zenEnabled }
  );
}

test('ZEN-005: the HTML bootstrap reads Zen before the application and skips background downloads', async ({
  page,
}) => {
  await seed(page, true);
  const downloads: string[] = [];
  page.on('request', (entry) => {
    if (['image', 'fetch'].includes(entry.resourceType())) downloads.push(entry.url());
  });
  let release!: () => void;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/app/index.ts', async (route) => {
    await pending;
    await route.continue();
  });
  try {
    await page.goto(process.env.SKADI_URL!, { waitUntil: 'commit' });
    await expect(page.locator('html')).toHaveAttribute('data-zen-mode', 'true');
    await expect(page.locator('#skadi-bootstrap .spinner')).toHaveCSS('animation-name', 'none');
    await expect(page.locator('.applicationCanvas')).toHaveCount(0);
  } finally {
    release();
  }
  await interfaceScreen(page, 'login');
  const sources = await page.evaluate(() =>
    window.__skadiUi.graphics().map((entry) => entry.source)
  );
  expect(sources.filter((url) => /mahjong-cafe|\/backgrounds\/|\/characters\//.test(url))).toEqual(
    []
  );
  expect(downloads.filter((url) => /mahjong-cafe|\/backgrounds\//.test(url))).toEqual([]);
});

test('ZEN-006: replay download and table preparation keep a static loader without selected artwork', async ({
  page,
}) => {
  await seed(page, true);
  await page.addInitScript(() =>
    localStorage.setItem(
      'skadi.shopSelection',
      JSON.stringify({
        personId: 1,
        ids: ['background:above-the-cloudline'],
      })
    )
  );
  const downloads: string[] = [];
  page.on('request', (entry) => {
    if (['image', 'fetch'].includes(entry.resourceType())) downloads.push(entry.url());
  });
  const replay = readFileSync(
    new URL('../../Common/replay/testdata/usual.json', import.meta.url),
    'utf8'
  );
  let release!: () => void;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(new URL('/__zen-replay__.json', process.env.SKADI_URL).href, async (route) => {
    await pending;
    await route.fulfill({ body: replay, contentType: 'application/json' });
  });
  try {
    await page.goto(new URL('/replay?url=/__zen-replay__.json', process.env.SKADI_URL).href, {
      waitUntil: 'domcontentloaded',
    });
    const ui = canvasUi(page);
    await expect(ui.getByText('Loading replay…', { exact: true })).toBeVisible();
    await expect(ui.getByRole('progressbar')).toHaveCount(1);
    const backgroundControls = async () =>
      (await ui.all()).filter(
        (control) => control.name.startsWith('loading-background') && control.visible
      );
    expect(await backgroundControls()).toEqual([]);
    await page.clock.install();
    await page.clock.pauseAt(new Date(Date.now() + 1000));
    const clip = { x: 200, y: 180, width: 800, height: 400 };
    const before = await page.screenshot({ clip });
    await page.clock.fastForward(11000);
    expect(await page.screenshot({ clip })).toEqual(before);
    expect(await backgroundControls()).toEqual([]);
    expect(downloads.filter((url) => /mahjong-cafe|\/backgrounds\//.test(url))).toEqual([]);
    await page.clock.resume();
    release();
    await expect(ui.getByRole('button', { name: 'Show wall', exact: true })).toBeEnabled({
      timeout: 30000,
    });
    await expect(ui.getByText('Loading replay…', { exact: true })).toBeHidden();
    expect(downloads.filter((url) => /mahjong-cafe|\/backgrounds\//.test(url))).toEqual([]);
  } finally {
    release();
  }
});

test('ZEN-001: settings preserve saved artwork, cosmetics and audio while zen hides character controls', async ({
  page,
}) => {
  await seed(page, false);
  await page.goto(
    new URL('/screen-preview?embedded=1&screen=home-code', process.env.SKADI_URL).href
  );
  await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true', {
    timeout: 60000,
  });
  const ui = canvasUi(page);
  await expect(ui.getByRole('button', { name: 'My team', exact: true })).toBeVisible();
  expect(
    (await ui.all())
      .filter((control) => economyControls.includes(control.name) && control.visible)
      .map((control) => control.name)
      .sort()
  ).toEqual([...economyControls].sort());
  await ui.getByRole('button', { name: 'Settings', exact: true }).click();
  await ui.getByRole('button', { name: 'Zen mode', exact: true }).click();
  await expect(
    ui.getByRole('dialog', { name: 'Reload to change Zen mode?', exact: true })
  ).toBeVisible();
  await expect(
    ui.getByText('Changing Zen mode requires reloading the page.', { exact: true })
  ).toBeVisible();
  await ui.getByRole('button', { name: 'Cancel', exact: true }).click();
  expect(await page.evaluate(() => localStorage.getItem('skadi.zenMode'))).toBe('false');
  await ui.getByRole('button', { name: 'Zen mode', exact: true }).click();
  await Promise.all([
    page.waitForEvent('domcontentloaded'),
    ui.getByRole('button', { name: 'Reload', exact: true }).click(),
  ]);
  await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
  await ui.getByRole('button', { name: 'Settings', exact: true }).click();
  await expect(ui.getByRole('button', { name: 'Music: on', exact: true })).toBeEnabled();
  await expect(ui.getByRole('slider', { name: 'Music volume', exact: true })).toBeEnabled();
  const voices = ui.getByRole('button', { name: 'Character voices: on', exact: true });
  const volume = ui.getByRole('slider', { name: 'Character voices volume', exact: true });
  await expect(voices).toBeEnabled();
  await expect(volume).toBeEnabled();
  const zen = await ui.getByRole('button', { name: 'Zen mode', exact: true }).boundingBox();
  const voiceRow = await voices.boundingBox();
  expect(zen.x).toBe(voiceRow.x);
  expect(zen.y).toBeGreaterThan(voiceRow.y + voiceRow.height);
  await page.screenshot({ path: test.info().outputPath('skadi-settings-zen.png') });
  await voices.click();
  await expect(volume).toBeDisabled();
  await expect(ui.getByRole('slider', { name: 'Effects volume', exact: true })).toBeEnabled();
  await ui.getByRole('button', { name: 'Character voices: off', exact: true }).click();
  await expect(volume).toBeEnabled();
  await expect(ui.getByRole('button', { name: 'My team', exact: true })).toBeHidden();
  expect(
    (await ui.all()).filter((control) => economyControls.includes(control.name) && control.visible)
  ).toEqual([]);
  expect(
    (await ui.all()).find((control) => control.name === 'menu-portrait')?.visible ?? false
  ).toBe(false);
  await expect(ui.getByRole('button', { name: 'Customization', exact: true })).toBeHidden();
  await expect(ui.getByRole('button', { name: 'Tile backs', exact: true })).toBeHidden();
  await expect(ui.getByRole('button', { name: 'Riichi sticks', exact: true })).toBeHidden();
  await ui.getByRole('button', { name: 'Zen mode', exact: true }).click();
  await Promise.all([
    page.waitForEvent('domcontentloaded'),
    ui.getByRole('button', { name: 'Reload', exact: true }).click(),
  ]);
  await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
  await ui.getByRole('button', { name: 'Settings', exact: true }).click();
  await expect(ui.getByRole('button', { name: 'Music: on', exact: true })).toBeEnabled();
  await ui.getByRole('button', { name: 'Close settings', exact: true }).click();
  await expect(ui.getByRole('button', { name: 'My team', exact: true })).toBeVisible();
  expect(
    (await ui.all())
      .filter((control) => economyControls.includes(control.name) && control.visible)
      .map((control) => control.name)
      .sort()
  ).toEqual([...economyControls].sort());
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('skadi.cosmetics')!))).toEqual(
    preferences
  );
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('skadi.audio')!).music)).toBe(
    true
  );
});

test('ZEN-003: signed-in Zen menus hide currencies, tickets and shop while navigation stays available', async ({
  page,
  request,
}) => {
  await seed(page, true);
  const [person] = await createTestAccounts(request, 1);
  const requests: string[] = [];
  page.on('request', (entry) => requests.push(entry.url()));
  await page.goto(process.env.SKADI_URL!);
  await interfaceScreen(page, 'login');
  await chooseLogin(page);
  await authUi(page).getByLabel('Email', { exact: true }).fill(person.email);
  await authUi(page).getByLabel('Password', { exact: true }).fill(person.password);
  await authUi(page).getByRole('button', { name: 'Log in', exact: true }).click();
  await interfaceScreen(page, 'home');
  const ui = canvasUi(page);
  const check = async () =>
    expect(
      (await ui.all()).filter(
        (control) => economyControls.includes(control.name) && control.visible
      )
    ).toEqual([]);
  await check();
  await clickInterface(page, 'common-lobby');
  await interfaceScreen(page, 'lobby');
  await check();
  await clickInterface(page, 'player-nickname');
  await interfaceScreen(page, 'profile');
  await check();
  await clickInterface(page, 'menu-back');
  await interfaceScreen(page, 'lobby');
  await check();
  expect(requests.some((url) => url.endsWith('/GetOnlineCharacters'))).toBe(false);
  expect(
    requests.filter((url) =>
      /\/(BuyOnline|SpendOnline|RefillOnline|ContributeOnline|UnlockOnline)/.test(url)
    )
  ).toEqual([]);
});

test('ZEN-004: final standings show scores and rating without coin gains or losses', async ({
  page,
}) => {
  await seed(page, true);
  await page.goto(new URL('/__scene-tests__', process.env.SKADI_URL).href);
  await expect
    .poll(() => page.evaluate(() => !!window.__skadiSceneTest), { timeout: 30000 })
    .toBe(true);
  await page.evaluate(() => window.__skadiSceneTest.whenIdle());
  await page.clock.install();
  await page.clock.pauseAt(new Date(Date.now() + 1000));
  await page.evaluate(() => window.__skadiSceneTest.finishSession(true));
  await page.clock.runFor(2200);
  const dialog = canvasUi(page).getByRole('dialog', { name: 'Game results' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('row')).toHaveCount(4);
  await expect(dialog).toContainText('42,000');
  await expect(dialog).toContainText('Rookie · 120 (+30)');
  await expect(dialog.getByText(/^Coins:/)).toHaveCount(0);
});

test('ZEN-002: gameplay uses names and plain declaration labels without stickers or shared cosmetic changes', async ({
  page,
}) => {
  await seed(page, true);
  await page.clock.install();
  await page.goto(new URL('/__scene-tests__?audio', process.env.SKADI_URL).href);
  await expect
    .poll(() => page.evaluate(() => !!window.__skadiSceneTest), { timeout: 30000 })
    .toBe(true);
  await page.evaluate(() => window.__skadiSceneTest.whenIdle());
  const settingsUi = canvasUi(page);
  await settingsUi.getByRole('button', { name: 'Settings', exact: true }).click();
  await expect(settingsUi.getByRole('button', { name: 'Zen mode', exact: true })).toBeHidden();
  await settingsUi.getByRole('button', { name: 'Close settings', exact: true }).click();
  const ui = canvasUi(page);
  await expect(ui.getByText('Eidolon 1', { exact: true })).toBeVisible();
  expect(
    (await ui.all()).filter((control) => control.name.startsWith('hud-avatar-') && control.visible)
  ).toHaveLength(0);
  await expect(ui.getByRole('button', { name: 'Stickers', exact: true })).toBeHidden();
  await page.evaluate(() =>
    window.__skadiSceneTest.customize({
      101: { riichiStick: 'fish' },
    })
  );
  await page.evaluate(() => window.__skadiSceneTest.whenIdle());
  const cosmetics = await page.evaluate(() => window.__skadiSceneTest.customization());
  expect(cosmetics.preferences).toEqual(preferences);
  expect(cosmetics.shared?.[101]).toEqual({
    riichiStick: 'fish',
  });
  await page.clock.pauseAt(new Date(Date.now() + 1000));
  await page.evaluate(() => window.__skadiSceneTest.declareWin('ron', 1));
  await page.clock.runFor(350);
  const declarations = await page.evaluate(() => window.__skadiSceneTest.announcements());
  expect(declarations.length).toBeGreaterThan(0);
  expect(declarations.every((declaration) => !declaration.portraitLoaded)).toBe(true);
  expect(await page.evaluate(() => window.__skadiSceneTest.declarationBackdrop())).toMatchObject({
    captures: 0,
    draws: 0,
    size: null,
  });
  expect((await page.evaluate(() => window.__skadiSceneTest.customization())).effects).toEqual([]);
  await page
    .locator('.applicationCanvas')
    .screenshot({ path: test.info().outputPath('zen-declaration.png') });
});
