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

import { type APIRequestContext, type Page } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { test, addonContext } from './utils/addon-test';
import { createTestAccounts } from './utils/accounts';
import { authUi, dismissWelcomeNickname } from './utils/skadi-auth';
import { canvasUi, expect } from './utils/skadi-canvas';
import { interfaceControls, interfaceScreen } from './utils/skadi-interface';
import { withScreenshotsOnTestFail } from './utils/screenshots';

withScreenshotsOnTestFail();
test.use({ addonEnabled: false, viewport: { width: 1280, height: 768 } });
test.setTimeout(90_000);

const guestKey = 'skadi.welcome.guest';
const offerMessage =
  'As a new visitor, you’re entitled to some bonus coins that you can exchange for "lucky tickets" — and I’ll throw in three extra tickets just for you, free of charge! Pretty great, right? You can earn more coins by playing the game — you do know how to play Riichi, don’t you?';
const harukaMessage =
  'Welcome to Little Sparrow! It’s not often that we see new faces here in Eastern Harbour, tee-hee! I’m Haruka, and that’s my friend Midori over at the table. Nice to meet you! Would you like some tea?';
const openingMessage =
  '...the door creaked, and a small bell chimed. You look around the small café, trying to spot a waiter. Your gaze is drawn to several automatic mahjong tables, where a couple of young women are chatting pleasantly at one of them. They notice you, and one of them walks over to greet the new arrival.';

const frey = (method: string) => new URL('/v2/common.Frey/' + method, process.env.FREY_URL).href;
const reveal = (page: Page) =>
  canvasUi(page).getByRole('button', { name: 'Click to reveal the message', exact: true });
const next = (page: Page) =>
  canvasUi(page).getByRole('button', { name: 'Click to continue', exact: true });
const enter = (page: Page) =>
  canvasUi(page).getByRole('button', { name: 'Click to enter', exact: true });

async function message(page: Page) {
  return (
    (await interfaceControls(page)).find((control) => control.name === 'welcome-message')?.text ??
    ''
  );
}

async function signIn(
  page: Page,
  request: APIRequestContext,
  person: { email: string; password: string }
) {
  const response = await request.post(frey('Authorize'), { data: person });
  await expect(response).toBeOK();
  const identity = await response.json();
  await page.context().addCookies([
    {
      name: 'pid',
      value: String(identity.personId),
      domain: process.env.COOKIE_DOMAIN!,
      path: '/',
    },
    { name: 'auth', value: identity.authToken, domain: process.env.COOKIE_DOMAIN!, path: '/' },
    { name: 'lng', value: 'en', domain: process.env.COOKIE_DOMAIN!, path: '/' },
  ]);
  await page.goto(process.env.SKADI_URL!);
  return {
    'X-Current-Person-Id': String(identity.personId),
    'X-Auth-Token': identity.authToken,
  };
}

test('all supported welcome translations reach the real text boxes and fit with the gifts', async ({
  page,
  context,
  request,
}, info) => {
  test.setTimeout(120_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const [person] = await createTestAccounts(request, 1);
  const headers = await signIn(page, request, person);
  const places: Record<string, [string, string]> = {
    ru: ['Воробушек', 'Восточной Гавани'],
    be: ['Верабейку', 'Усходняй Гавані'],
    de: ['Little Sparrow', 'Osthafen'],
    ko: ['리틀 스패로', '동쪽 항구 마을'],
    jp: ['リトルスパロー', '東港'],
    cn: ['小麻雀', '东港'],
    ema: ['Little Sparrow', 'Eastern Harbour'],
  };
  for (const language of ['ru', 'be', 'de', 'ko', 'jp', 'cn', 'ema']) {
    const response = await request.get(
      new URL(`/app/i18n/${language}.json`, process.env.SKADI_URL).href
    );
    await expect(response).toBeOK();
    const catalog = (await response.json()) as {
      items: Array<{ entry: string; translation: string }>;
    };
    const expected = [openingMessage, harukaMessage, offerMessage].map((source) => {
      const translation = catalog.items.find((item) => item.entry === source)?.translation;
      expect(translation).toBeTruthy();
      if (language !== 'ema') expect(translation).not.toBe(source);
      return translation!;
    });
    const [cafe, town] = places[language];
    // These names come from the established character stories, not a fresh
    // translation of the English place names for the welcome screen.
    expect(expected[1]).toContain(cafe);
    expect(expected[1]).toContain(town);
    const cafeStem = language === 'ru' ? 'Воробуш' : language === 'be' ? 'Верабей' : cafe;
    const townStem =
      language === 'ru'
        ? 'Восточн'
        : language === 'be'
          ? 'Усходн'
          : language === 'ko'
            ? '동쪽 항구'
            : town;
    for (const item of catalog.items) {
      if (typeof item.entry !== 'string' || typeof item.translation !== 'string') continue;
      if (item.entry.toLowerCase().includes('little sparrow'))
        expect(item.translation).toContain(cafeStem);
      if (item.entry.includes('Eastern Harbour')) expect(item.translation).toContain(townStem);
    }
    await context.addCookies([
      { name: 'lng', value: language, domain: process.env.COOKIE_DOMAIN!, path: '/' },
    ]);
    await page.goto(process.env.SKADI_URL!);
    await interfaceScreen(page, 'welcome');
    for (let stage = 0; stage < 3; stage++) {
      await expect.poll(() => message(page)).toBe(expected[stage]);
      const controls = await interfaceControls(page);
      const block = controls.find((control) => control.name === 'welcome-message-block')!.bounds;
      const text = controls.find((control) => control.name === 'welcome-message')!;
      expect(text.fontSize).toBe(28);
      expect(block.y).toBeGreaterThanOrEqual(0);
      expect(block.y + block.height).toBeLessThanOrEqual(768);
      expect(text.bounds.y + text.bounds.height).toBeLessThanOrEqual(block.y + block.height);
      if (stage < 2) await canvasUi(page).getByRole('button').click();
      else {
        expect(controls.some((control) => control.name === 'welcome-instruction')).toBe(false);
        for (const id of ['silver', 'coins']) {
          const gift = controls.find((control) => control.name === `welcome-gift-${id}`)!.bounds;
          expect(gift.y).toBeGreaterThanOrEqual(text.bounds.y + text.bounds.height);
          expect(gift.y + gift.height).toBeLessThanOrEqual(block.y + block.height);
        }
        await page.screenshot({ path: info.outputPath(`welcome-gifts-${language}.png`) });
      }
      if (stage === 1) await dismissWelcomeNickname(page);
    }
  }
  // Browsing localized messages alone never acknowledges or awards the gift.
  const account = await request.post(frey('GetOnlineAccount'), { data: {}, headers });
  await expect(account).toBeOK();
  const wallet = await account.json();
  expect(wallet.welcomeCompleted ?? false).toBe(false);
  expect(wallet.coins ?? 0).toBe(0);
  expect(wallet.silverTickets ?? 0).toBe(0);
});

test('three messages reveal on click, Haruka stays for both replies, and completion follows the account to another browser', async ({
  page,
  request,
  browser,
}) => {
  const [person, another] = await createTestAccounts(request, 2);
  const taken = 'N' + randomUUID().replaceAll('-', '').slice(0, 10);
  const identity = await (await request.post(frey('Authorize'), { data: another })).json();
  await expect(
    await request.post(frey('UpdateOnlineNickname'), {
      headers: {
        'X-Current-Person-Id': String(identity.personId),
        'X-Auth-Token': identity.authToken,
      },
      data: { nickname: taken },
    })
  ).toBeOK();
  // An anonymous browser flag must never suppress a registered account's first visit.
  await page.addInitScript((key) => localStorage.setItem(key, '1'), guestKey);
  let completions = 0;
  page.on('request', (outgoing) => {
    if (outgoing.url().endsWith('/CompleteOnlineWelcome')) completions++;
  });
  const headers = await signIn(page, request, person);
  const account = async () =>
    (await request.post(frey('GetOnlineAccount'), { data: {}, headers })).json();
  await interfaceScreen(page, 'welcome');
  await expect(reveal(page)).toBeVisible();
  const partial = await message(page);
  const openingBlock = (await interfaceControls(page)).find(
    (control) => control.name === 'welcome-message-block'
  )!.bounds;
  expect(Math.abs(openingBlock.width - 992 * 0.7)).toBeLessThan(1);
  expect(Math.abs(openingBlock.x + openingBlock.width / 2 - 640)).toBeLessThan(1);
  expect(partial.length).toBeGreaterThan(0);
  expect(partial.length).toBeLessThan(openingMessage.length);
  expect(
    (await interfaceControls(page)).some((control) => control.name === 'welcome-instruction')
  ).toBe(false);
  await expect.poll(async () => (await message(page)).length).toBeGreaterThan(partial.length);
  expect(
    (await interfaceControls(page)).find((control) => control.name === 'menu-background')?.source
  ).toContain('mahjong-cafe-anime');
  expect((await interfaceControls(page)).some((control) => control.name === 'menu-portrait')).toBe(
    false
  );
  await page.screenshot({ path: test.info().outputPath('opening-magic.png') });
  // Click outside the text panel: the whole screen is the reveal/advance target.
  await page.mouse.click(1200, 710);
  await expect(next(page)).toBeVisible();
  expect(await message(page)).toBe(openingMessage);
  const openingControls = await interfaceControls(page);
  expect(openingControls.some((control) => control.name === 'welcome-speaker')).toBe(false);
  expect(openingControls.find((control) => control.name === 'welcome-message')?.fontSize).toBe(28);
  expect(openingControls.some((control) => control.name === 'welcome-instruction')).toBe(false);
  expect(
    openingControls.find((control) => control.name === 'welcome-message-block')!.bounds
  ).toEqual(openingBlock);
  expect(completions).toBe(0);
  await page.screenshot({ path: test.info().outputPath('opening-revealed.png') });
  await next(page).click();
  await expect(reveal(page)).toBeVisible({ timeout: 30_000 });
  await reveal(page).click();
  await expect(next(page)).toBeVisible();
  expect(await message(page)).toBe(harukaMessage);
  expect(
    (await interfaceControls(page)).some((control) => control.name === 'welcome-instruction')
  ).toBe(false);
  let portrait = (await interfaceControls(page)).find(
    (control) => control.name === 'menu-portrait'
  )!;
  expect(portrait.metadata).toMatchObject({ characterId: 'female1', artworkUploads: 1 });
  expect(portrait.bounds.x).toBeGreaterThan(640);
  const portraitSource = portrait.source;
  await page.screenshot({ path: test.info().outputPath('haruka-welcome.png') });
  await next(page).click();
  const nicknameDialog = page.getByRole('dialog', { name: 'Change nickname', exact: true });
  await expect(nicknameDialog).toBeVisible();
  expect(await message(page)).toBe(harukaMessage);
  expect(completions).toBe(0);
  const nicknameFrame = page.frameLocator('dialog.skadiNicknameOverlay iframe');
  const nicknameInput = nicknameFrame.getByRole('textbox', {
    name: 'How do we call you?',
    exact: true,
  });
  await expect(nicknameInput).toBeEditable();
  await page.screenshot({ path: test.info().outputPath('welcome-nickname.png') });
  await nicknameInput.fill(taken);
  await nicknameFrame.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(nicknameFrame.getByRole('alert')).toHaveText('This nickname is already taken');
  await expect(nicknameDialog).toBeVisible();
  expect(await message(page)).toBe(harukaMessage);
  const nickname = 'N' + randomUUID().replaceAll('-', '').slice(0, 10);
  await nicknameInput.fill(nickname);
  await nicknameFrame.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(nicknameDialog).toBeHidden();
  await expect(reveal(page)).toBeVisible();
  await reveal(page).click();
  await expect(enter(page)).toBeVisible();
  expect(await message(page)).toBe(offerMessage);
  const gifts = await interfaceControls(page);
  expect(gifts.some((control) => control.name === 'welcome-instruction')).toBe(false);
  for (const [name, label] of [
    ['welcome-gift-silver', 'Silver tickets: 3'],
    ['welcome-gift-coins', 'Coins: 3000'],
  ]) {
    const gift = gifts.find((item) => item.name === name)!;
    expect(gift.label).toBe(label);
    const panel = gifts.find((item) => item.name === 'welcome-message-block')!.bounds;
    expect(gift.bounds.y + gift.bounds.height).toBeLessThanOrEqual(panel.y + panel.height);
  }
  expect((await account()).coins ?? 0).toBe(0);
  expect((await account()).silverTickets ?? 0).toBe(0);
  portrait = (await interfaceControls(page)).find((control) => control.name === 'menu-portrait')!;
  expect(portrait.source).toBe(portraitSource);
  expect(portrait.metadata).toMatchObject({ artworkUploads: 1 });
  expect((await account()).welcomeCompleted ?? false).toBe(false);
  expect(completions).toBe(0);
  await page.screenshot({ path: test.info().outputPath('haruka-team.png') });
  await enter(page).click();
  await interfaceScreen(page, 'home');
  const people = await request.post(frey('GetPersonalInfo'), {
    headers,
    data: { ids: [Number(headers['X-Current-Person-Id'])] },
  });
  await expect(people).toBeOK();
  expect((await people.json()).people[0]).toMatchObject({ title: person.title, nickname });
  expect(completions).toBe(1);
  expect(await account()).toMatchObject({ welcomeCompleted: true, coins: 3000, silverTickets: 3 });
  const repeated = await request.post(frey('CompleteOnlineWelcome'), { data: {}, headers });
  await expect(repeated).toBeOK();
  expect(await account()).toMatchObject({ coins: 3000, silverTickets: 3 });
  expect(
    (await interfaceControls(page)).find((item) => item.name === 'coin-count-label')?.text
  ).toBe('3,000');
  expect(
    (await interfaceControls(page)).find((item) => item.name === 'ticket-SILVER-label')?.text
  ).toBe('3');
  await page.reload();
  await interfaceScreen(page, 'home');
  await page.evaluate(() => history.back());
  await interfaceScreen(page, 'home');
  const otherContext = await addonContext(browser, { viewport: { width: 1280, height: 768 } });
  try {
    const other = await otherContext.newPage();
    await signIn(other, request, person);
    await interfaceScreen(other, 'home');
    expect(await other.evaluate((key) => localStorage.getItem(key), guestKey)).toBeNull();
    await signIn(other, request, another);
    await interfaceScreen(other, 'welcome');
    await expect(reveal(other)).toBeVisible();
  } finally {
    await otherContext.close();
  }
});

test('closing or escaping the welcome nickname overlay continues without changing the name', async ({
  page,
  request,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const [person] = await createTestAccounts(request, 1);
  const saves: string[] = [];
  page.on('request', (outgoing) => {
    if (outgoing.url().endsWith('/UpdateOnlineNickname')) saves.push(outgoing.url());
  });
  const headers = await signIn(page, request, person);
  const original = await (
    await request.post(frey('GetPersonalInfo'), {
      headers,
      data: { ids: [Number(headers['X-Current-Person-Id'])] },
    })
  ).json();
  for (const close of ['button', 'escape']) {
    await interfaceScreen(page, 'welcome');
    await expect(next(page)).toBeVisible();
    await next(page).click();
    await expect.poll(() => message(page)).toBe(harukaMessage);
    await next(page).click();
    const dialog = page.locator('dialog.skadiNicknameOverlay');
    await expect(dialog).toBeVisible();
    if (close === 'button') await dismissWelcomeNickname(page);
    else {
      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();
    }
    await expect(enter(page)).toBeVisible();
    expect(await message(page)).toBe(offerMessage);
    const wallet = await request.post(frey('GetOnlineAccount'), { headers, data: {} });
    expect((await wallet.json()).welcomeCompleted ?? false).toBe(false);
    await page.reload();
  }
  const persisted = await request.post(frey('GetPersonalInfo'), {
    headers,
    data: { ids: [Number(headers['X-Current-Person-Id'])] },
  });
  const current = (await persisted.json()).people[0];
  expect(current.title).toBe(original.people[0].title);
  expect(current.nickname ?? '').toBe(original.people[0].nickname ?? '');
  expect(saves).toEqual([]);
});

test('anonymous players skip the welcome and never create wallet requests or local flags', async ({
  page,
  context,
}) => {
  const freyRequests: string[] = [];
  page.on('request', (outgoing) => {
    if (outgoing.url().includes('/common.Frey/')) freyRequests.push(outgoing.url());
  });
  await page.goto(process.env.SKADI_URL!);
  await authUi(page).getByRole('button', { name: 'Play anonymously', exact: true }).click();
  await interfaceScreen(page, 'lobby');
  await expect(
    canvasUi(page).getByRole('dialog', { name: 'Welcome to Little Sparrow', exact: true })
  ).toBeHidden();
  expect(await page.evaluate((key) => localStorage.getItem(key), guestKey)).toBeNull();
  await page.reload();
  await interfaceScreen(page, 'lobby');
  await context.clearCookies();
  await page.evaluate(() => localStorage.removeItem('skadi.guest'));
  await page.reload();
  await authUi(page).getByRole('button', { name: 'Play anonymously', exact: true }).click();
  await interfaceScreen(page, 'lobby');
  expect(freyRequests).toEqual([]);
});

test('incomplete stories restart, failed flag reads and writes can retry, and saving never exposes the main menu early', async ({
  page,
  request,
}) => {
  test.setTimeout(150_000);
  const [person] = await createTestAccounts(request, 1);
  await page.route(
    '**/common.Frey/GetOnlineAccount',
    (route) => route.fulfill({ status: 503, json: { code: 'unavailable', msg: 'Try again' } }),
    { times: 9 }
  );
  await signIn(page, request, person);
  await interfaceScreen(page, 'welcome');
  await expect(canvasUi(page).getByRole('button', { name: 'Retry', exact: true })).toBeVisible({
    timeout: 20_000,
  });
  await canvasUi(page).getByRole('button', { name: 'Retry', exact: true }).click();
  await expect(reveal(page)).toBeVisible();
  await reveal(page).click();
  await next(page).click();
  await expect(reveal(page)).toBeVisible();
  await page.reload();
  await interfaceScreen(page, 'welcome');
  await expect(reveal(page)).toBeVisible();
  await reveal(page).click();
  expect(await message(page)).toBe(openingMessage);
  for (let i = 0; i < 2; i++) {
    if (i === 1)
      await page.route(
        '**/common.Frey/Me',
        (route) => route.fulfill({ status: 503, json: { code: 'unavailable', msg: 'Try again' } }),
        { times: 9 }
      );
    await next(page).click();
    if (i === 1) {
      const retry = canvasUi(page).getByRole('button', { name: 'Click to try again', exact: true });
      await expect(retry).toBeVisible({ timeout: 20_000 });
      await retry.click();
      await dismissWelcomeNickname(page);
    }
    await expect(reveal(page)).toBeVisible();
    await reveal(page).click();
  }
  let attempts = 0;
  let release!: () => void;
  const wait = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/common.Frey/CompleteOnlineWelcome', async (route) => {
    attempts++;
    if (attempts <= 9)
      return route.fulfill({ status: 503, json: { code: 'unavailable', msg: 'Try again' } });
    await wait;
    await route.continue();
  });
  await enter(page).click();
  await expect(
    canvasUi(page).getByRole('button', { name: 'Click to try again', exact: true })
  ).toBeVisible({ timeout: 20_000 });
  const error = canvasUi(page).getByText('Unable to save your welcome story. Click to try again.', {
    exact: true,
  });
  await expect(error).toBeVisible();
  await expect(error).toBeHidden({ timeout: 7000 });
  await canvasUi(page).getByRole('button', { name: 'Click to try again', exact: true }).click();
  await expect.poll(() => attempts).toBe(10);
  await expect(
    canvasUi(page).getByRole('progressbar', { name: 'Loading…', exact: true })
  ).toBeVisible();
  expect((await page.evaluate(() => window.__skadiUi.state())).screen).toBe('welcome');
  await page.mouse.click(1200, 710);
  expect(attempts).toBe(10);
  release();
  await interfaceScreen(page, 'home');
});

test('Zen retains only the story text, reduced motion reveals instantly, and keyboard/touch advance normally', async ({
  page,
  context,
  request,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => localStorage.setItem('skadi.zenMode', 'true'));
  const artwork: string[] = [];
  page.on('request', (outgoing) => {
    if (outgoing.resourceType() !== 'script' && /mahjong-cafe|female1(?:-|\.)/.test(outgoing.url()))
      artwork.push(outgoing.url());
  });
  const [person] = await createTestAccounts(request, 1);
  await signIn(page, request, person);
  await interfaceScreen(page, 'welcome');
  await expect(next(page)).toBeVisible();
  expect(await message(page)).toBe(openingMessage);
  await page.locator('.applicationCanvas').focus();
  await page.keyboard.press('Enter');
  await expect(next(page)).toBeVisible();
  await expect.poll(() => message(page)).toMatch(/^Welcome to Little Sparrow/);
  await page.keyboard.press('Space');
  await dismissWelcomeNickname(page);
  await expect(enter(page)).toBeVisible();
  // Dispatch a genuine touch sequence through the Chromium input API.
  const cdp = await context.newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x: 1200, y: 710 }],
  });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await interfaceScreen(page, 'home');
  expect(artwork).toEqual([]);
});

test('text blocks fade smoothly on the GPU before letters start, while Haruka stays visible', async ({
  page,
}) => {
  await page.clock.install();
  await page.goto(new URL('/?preview=welcome-haruka', process.env.SKADI_URL).href);
  await expect(reveal(page)).toBeVisible({ timeout: 30_000 });
  await reveal(page).click();
  await expect(next(page)).toBeVisible();
  await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 1000));
  await next(page).click();
  const frame = () => page.evaluate(() => window.__skadiUi.frame());
  const nicknameDialog = page.locator('dialog.skadiNicknameOverlay');
  await expect(nicknameDialog).toBeVisible();
  const rendering = (paused: boolean) =>
    page.locator('.applicationCanvas').evaluate((canvas, value) => {
      (
        canvas as HTMLCanvasElement & { skadiPlayback: { pauseRendering(paused: boolean): void } }
      ).skadiPlayback.pauseRendering(value);
    }, paused);
  // The modal's DOM animation uses a separate clock. Hold native playback until
  // it has closed, then sample the welcome fade from its first actual frame.
  await rendering(true);
  await nicknameDialog.locator('.skadiNicknameClose').click();
  await page.clock.runFor(200);
  await expect(nicknameDialog).toBeHidden();
  await rendering(false);
  await frame();
  const alpha = async () =>
    (await interfaceControls(page)).find((control) => control.name === 'welcome-screen')!.alpha;
  const revision = () =>
    page
      .locator('.applicationCanvas')
      .evaluate(
        (canvas) =>
          (canvas as HTMLCanvasElement & { skadiStatus(): { uiRevision: number } }).skadiStatus()
            .uiRevision
      );
  const before = await revision();
  expect(await alpha()).toBe(0);
  expect(await message(page)).toBe('');
  await page.clock.runFor(112);
  await frame();
  const middle = await alpha();
  expect(middle).toBeGreaterThan(0.1);
  expect(middle).toBeLessThan(0.9);
  expect(await message(page)).toBe('');
  const portrait = (await interfaceControls(page)).find(
    (control) => control.name === 'menu-portrait'
  )!;
  expect(portrait.alpha).toBe(1);
  expect(portrait.metadata).toMatchObject({ artworkUploads: 1 });
  await page.clock.runFor(80);
  await frame();
  expect(await alpha()).toBeGreaterThan(middle);
  expect(await message(page)).toBe('');
  expect(await revision()).toBe(before);
  await page.clock.runFor(80);
  await frame();
  expect(await alpha()).toBe(1);
  expect((await message(page)).length).toBeGreaterThan(0);
  expect((await message(page)).length).toBeLessThan(10);
});

test('the welcome waits behind the orientation prompt before starting its appearance and text', async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'userAgent', {
      value:
        'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
    });
    Object.defineProperty(navigator, 'userAgentData', { value: undefined });
  });
  await page.setViewportSize({ width: 640, height: 960 });
  await page.goto(new URL('/?preview=welcome', process.env.SKADI_URL).href);
  await expect(
    canvasUi(page).getByRole('dialog', { name: 'Landscape orientation required', exact: true })
  ).toBeVisible({ timeout: 30_000 });
  await page.clock.install();
  await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 1000));
  await page.clock.runFor(2000);
  await page.setViewportSize({ width: 1280, height: 768 });
  await page.evaluate(() => window.__skadiUi.frame());
  const alpha = async () =>
    (await interfaceControls(page)).find((control) => control.name === 'welcome-screen')!.alpha;
  expect(await alpha()).toBe(0);
  expect(await message(page)).toBe('');
  await page.clock.runFor(125);
  await page.evaluate(() => window.__skadiUi.frame());
  expect(await alpha()).toBeGreaterThan(0.1);
  expect(await alpha()).toBeLessThan(0.9);
  expect(await message(page)).toBe('');
  await page.clock.runFor(150);
  await page.evaluate(() => window.__skadiUi.frame());
  expect(await alpha()).toBe(1);
  expect((await message(page)).length).toBeGreaterThan(0);
  expect((await message(page)).length).toBeLessThan(10);
});

test('opening height fits the complete localized message before revealing it', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(new URL('/?preview=welcome', process.env.SKADI_URL).href);
  await expect(next(page)).toBeVisible({ timeout: 30_000 });
  const block = async () =>
    (await interfaceControls(page)).find((control) => control.name === 'welcome-message-block')!
      .bounds;
  const english = await block();
  // The bridge supplies resolved translations to the native renderer. Exercise
  // different lengths and scripts without adding test copy to real catalogs.
  const localized = [
    ['ru', 'Дверь кафе тихо скрипнула, и звякнул маленький колокольчик.'],
    [
      'de',
      'Die Tür knarrte leise, und eine kleine Glocke klingelte. Du schaust dich im gemütlichen Café um und entdeckst mehrere automatische Mahjongtische. Zwei junge Frauen unterhalten sich an einem der Tische. Sie bemerken dich und kommen herüber, um dich willkommen zu heißen. '
        .repeat(2)
        .trim(),
    ],
  ];
  const heights: number[] = [];
  for (const [language, text] of localized) {
    await page.locator('.applicationCanvas').evaluate(
      (canvas, value) => {
        const native = canvas as HTMLCanvasElement & {
          skadiState(): { language: string; welcome: { text: string } };
          skadiApply(state: unknown): void;
        };
        const state = native.skadiState();
        state.language = value.language;
        state.welcome.text = value.text;
        native.skadiApply(state);
      },
      { language, text }
    );
    await page.evaluate(() => window.__skadiUi.frame());
    expect(await message(page)).toBe(text);
    const bounds = await block();
    const controls = await interfaceControls(page);
    const body = controls.find((control) => control.name === 'welcome-message')!;
    expect(bounds.width).toBe(english.width);
    expect(body.fontSize).toBe(28);
    expect(body.bounds.y + body.bounds.height).toBeLessThanOrEqual(bounds.y + bounds.height - 31);
    expect(bounds.y + bounds.height).toBeLessThanOrEqual(768);
    expect(controls.some((control) => control.name === 'welcome-instruction')).toBe(false);
    heights.push(bounds.height);
  }
  expect(heights[0]).toBeLessThan(english.height);
  expect(heights[1]).toBeGreaterThan(english.height);
});
