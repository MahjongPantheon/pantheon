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
import { canvasUi, expect } from './utils/skadi-canvas';
import { clickInterface, interfaceScreen, interfaceControls } from './utils/skadi-interface';
import { withScreenshotsOnTestFail } from './utils/screenshots';

withScreenshotsOnTestFail();

const characterAvatars = [
  ...[
    ...Array.from({ length: 14 }, (_, index) => `female${index + 1}`),
    ...Array.from({ length: 4 }, (_, index) => `male${index + 1}`),
  ].flatMap((id) => [`${id}Avatar.avif`, `${id}_bondAvatar.avif`]),
  'charbotAvatar.avif',
];

test('SKADI-065: shell, selector and gameplay load only their required resources', async ({
  page,
  request,
}) => {
  test.setTimeout(120000);
  const [person] = await createTestAccounts(request, 1);
  await page.setViewportSize({ width: 1280, height: 768 });
  const downloads: string[] = [];
  page.on('request', (entry) => {
    if (['image', 'fetch'].includes(entry.resourceType()))
      downloads.push(new URL(entry.url()).pathname);
  });
  let releaseShell!: () => void;
  const shellHeld = new Promise<void>((resolve) => {
    releaseShell = resolve;
  });
  await page.route('**/assets/characters/female14_bondAvatar.avif', async (route) => {
    await shellHeld;
    await route.continue();
  });
  try {
    await page.goto(process.env.SKADI_URL!, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => !!window.__skadiUi);
    await expect(authUi(page).getByLabel('Email', { exact: true })).toBeHidden();
    await expect
      .poll(() => downloads.some((url) => url.endsWith('/female14_bondAvatar.avif')))
      .toBe(true);
    expect(
      downloads.filter((url) => url.includes('/characters/') && !url.endsWith('Avatar.avif'))
    ).toEqual([]);
    expect(downloads.filter((url) => /\.glb$|\/audio\//.test(url))).toEqual([]);
  } finally {
    releaseShell();
  }
  await interfaceScreen(page, 'login');
  const shell = await page.evaluate(() => window.__skadiUi.graphics());
  expect(shell.every((entry) => entry.loaded)).toBe(true);
  expect(
    shell
      .filter((entry) => entry.source.endsWith('Avatar.avif'))
      .map((entry) => entry.source.split('/').at(-1)!)
      .sort((a, b) => a.localeCompare(b))
  ).toEqual([...characterAvatars].sort((a, b) => a.localeCompare(b)));
  expect(shell.some((entry) => /\/surface\/|\/cosmetics\//.test(entry.source))).toBe(false);
  await chooseLogin(page);
  await authUi(page).getByLabel('Email', { exact: true }).fill(person.email);
  await authUi(page).getByLabel('Password', { exact: true }).fill(person.password);
  await clickInterface(page, 'login-submit');
  await interfaceScreen(page, 'home');
  let releasePortrait!: () => void;
  const portraitHeld = new Promise<void>((resolve) => {
    releasePortrait = resolve;
  });
  await page.route('**/assets/characters/female2.avif', async (route) => {
    await portraitHeld;
    await route.continue();
  });
  try {
    await clickInterface(page, 'characters-open');
    await interfaceScreen(page, 'characters');
    await clickInterface(page, 'view-female2');
    await expect
      .poll(
        async () =>
          (await interfaceControls(page)).find((entry) => entry.name === 'portrait-loading')
            ?.visible
      )
      .toBe(true);
    await expect(
      canvasUi(page).getByRole('button', { name: 'View outfit', exact: true })
    ).toBeVisible();
    await page.screenshot({ path: test.info().outputPath('portrait-loading.png') });
  } finally {
    releasePortrait();
  }
  await expect
    .poll(
      async () =>
        (await interfaceControls(page)).find((entry) => entry.name === 'portrait-loading')?.visible
    )
    .toBe(false);
  await expect
    .poll(
      async () =>
        (await interfaceControls(page)).find((entry) => entry.name === 'menu-portrait')?.source
    )
    .toContain('/female2.avif');
  const portraitDownloads = downloads.filter((url) => url.endsWith('/female2.avif')).length;
  await clickInterface(page, 'view-female1');
  await clickInterface(page, 'view-female2');
  expect(downloads.filter((url) => url.endsWith('/female2.avif'))).toHaveLength(portraitDownloads);
  expect(downloads.filter((url) => url.endsWith('Avatar.avif'))).toHaveLength(
    characterAvatars.length
  );
  expect(downloads.filter((url) => url.endsWith('.glb'))).toEqual([]);
  expect(downloads.some((url) => /\/audio\/(game|riichi)\.mp3$/.test(url))).toBe(false);
  await clickInterface(page, 'menu-back');
  await clickInterface(page, 'common-lobby');
  let releaseTable!: () => void;
  const tableHeld = new Promise<void>((resolve) => {
    releaseTable = resolve;
  });
  await page.route('**/assets/models/center.glb', async (route) => {
    await tableHeld;
    await route.continue();
  });
  try {
    await clickInterface(page, 'practice');
    await expect(canvasUi(page).getByRole('progressbar')).toBeVisible({ timeout: 30000 });
  } finally {
    releaseTable();
  }
  await expect(canvasUi(page).getByRole('status', { name: 'Loading…', exact: true })).toBeHidden({
    timeout: 30000,
  });
  await expect(page.locator('.gameTable canvas')).toBeVisible();
  for (const model of ['center', 'tableBorder', 'tile-rounded', 'riichiStick'])
    expect(
      downloads.some((url) => url.endsWith('/' + model + '.glb')),
      model
    ).toBe(true);
  expect(downloads.some((url) => url.endsWith('/tile.glb'))).toBe(false);
  expect(downloads.filter((url) => /\/surface\/.*\.avif$/.test(url))).toEqual([
    '/assets/surface/1.avif',
  ]);
  expect(downloads.filter((url) => /\/cosmetics\/back-.*\.avif$/.test(url))).toEqual([
    '/assets/cosmetics/back-cedar.avif',
  ]);
  for (const name of ['game', 'riichi', 'tile', 'dora', 'win'])
    expect(
      downloads.some((url) => url.endsWith('/audio/' + name + '.mp3')),
      name
    ).toBe(true);
});

test('SKADI-065: optional shell artwork failures do not trap login', async ({ page }) => {
  await page.route('**/assets/mahjong-cafe-anime.avif', (route) => route.abort());
  await page.route('**/assets/characters/female14_bondAvatar.avif', (route) => route.abort());
  await page.goto(process.env.SKADI_URL!);
  await interfaceScreen(page, 'login');
  await expect(authUi(page).getByTestId('forseti-login-continue')).toBeVisible();
});

test('SKADI-065: interface navigation stays interactive while page artwork loads', async ({
  page,
  request,
}) => {
  const [person] = await createTestAccounts(request, 1);
  await page.setViewportSize({ width: 1280, height: 768 });
  await page.goto(process.env.SKADI_URL!);
  await interfaceScreen(page, 'login');
  await chooseLogin(page);
  await authUi(page).getByLabel('Email', { exact: true }).fill(person.email);
  await authUi(page).getByLabel('Password', { exact: true }).fill(person.password);
  await clickInterface(page, 'login-submit');
  await interfaceScreen(page, 'home');

  let releaseArtwork!: () => void;
  const artworkHeld = new Promise<void>((resolve) => {
    releaseArtwork = resolve;
  });
  let stickRequests = 0;
  let faceRequests = 0;
  const stickSources = await page.evaluate(async (path) => {
    const { imageSources } = await import(path);
    return Object.entries(imageSources)
      .filter(([name]) => name.includes('/cosmetics/stick-'))
      .map(([, source]) => new URL(String(source), location.href).href);
  }, '/app/gui/helpers/graphicsSources.ts');
  expect(stickSources.length).toBeGreaterThan(0);
  await page.route(
    (url) => stickSources.includes(url.href),
    async (route) => {
      ++stickRequests;
      await artworkHeld;
      await route.continue();
    }
  );
  await page.route('**/assets/tiles/tile-values-original.avif', async (route) => {
    ++faceRequests;
    await artworkHeld;
    await route.continue();
  });
  const ui = canvasUi(page);
  const expectNoLoadingScreen = async () => {
    expect(
      (await ui.all()).filter((control) => control.name === 'loading-logo' && control.visible)
    ).toEqual([]);
  };
  try {
    await clickInterface(page, 'gem-count');
    await interfaceScreen(page, 'shop');
    await expect.poll(() => stickRequests).toBeGreaterThan(0);
    await expectNoLoadingScreen();
    await ui.getByRole('tab', { name: 'Table surfaces', exact: true }).click();
    await expectNoLoadingScreen();
    await clickInterface(page, 'menu-back');
    await interfaceScreen(page, 'home');
    await clickInterface(page, 'player-nickname');
    await interfaceScreen(page, 'profile');
    await expect.poll(() => faceRequests).toBeGreaterThan(0);
    await expectNoLoadingScreen();
    await ui.getByRole('tab', { name: 'Achievements', exact: true }).click();
    await expectNoLoadingScreen();
    await clickInterface(page, 'menu-back');
    await interfaceScreen(page, 'home');
    await expectNoLoadingScreen();
  } finally {
    releaseArtwork();
    await page.unrouteAll({ behavior: 'wait' });
  }
  await page.evaluate(() => window.__skadiUi.frame());
  await interfaceScreen(page, 'home');
  await expectNoLoadingScreen();
});

test('SKADI-065: Zen gameplay with muted music skips optional art and music downloads', async ({
  page,
  request,
}) => {
  test.setTimeout(90000);
  await page.addInitScript(() => {
    localStorage.setItem('skadi.zenMode', 'true');
    localStorage.setItem('skadi.audio', JSON.stringify({ music: false }));
  });
  const downloads: string[] = [];
  page.on('request', (entry) => {
    if (['image', 'fetch'].includes(entry.resourceType()))
      downloads.push(new URL(entry.url()).pathname);
  });
  const [person] = await createTestAccounts(request, 1);
  await page.goto(process.env.SKADI_URL!);
  await interfaceScreen(page, 'login');
  expect(downloads.filter((url) => /\/characters\/.*Avatar\.avif$/.test(url))).toEqual([]);
  await chooseLogin(page);
  await authUi(page).getByLabel('Email', { exact: true }).fill(person.email);
  await authUi(page).getByLabel('Password', { exact: true }).fill(person.password);
  await clickInterface(page, 'login-submit');
  await interfaceScreen(page, 'home');
  await clickInterface(page, 'common-lobby');
  await clickInterface(page, 'practice');
  await expect(canvasUi(page).getByRole('status', { name: 'Loading…', exact: true })).toBeHidden({
    timeout: 30000,
  });
  await expect(page.locator('.gameTable canvas')).toBeVisible();
  expect(
    downloads.filter((url) =>
      /mahjong-cafe|\/backgrounds\/|\/characters\/.*\.avif$|\/cosmetic-.*\.glb$|\/audio\/(lobby|game|riichi)\.mp3$/.test(
        url
      )
    )
  ).toEqual([]);
  const voices = downloads.filter((url) => url.includes('/characters/') && url.endsWith('.mp3'));
  expect(voices.length).toBeGreaterThan(0);
  expect(voices.every((url) => url.includes('/male1/'))).toBe(true);
});
