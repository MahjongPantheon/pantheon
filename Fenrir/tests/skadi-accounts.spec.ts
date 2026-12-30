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
  finishWelcome,
  createReturningSkadiAccounts as createTestAccounts,
} from './utils/skadi-auth';
import { test, addonContext } from './utils/addon-test';
import { type Dialog, type Page } from '@playwright/test';
import { randomBytes, randomUUID } from 'node:crypto';
import { canvasUi, expect } from './utils/skadi-canvas';
import { interfaceScreen } from './utils/skadi-interface';
import { skadiStoreModule } from './utils/skadi-hud';
import { withScreenshotsOnTestFail } from './utils/screenshots';
import { getLastMail } from './utils/mail';

withScreenshotsOnTestFail();
test.use({ addonEnabled: false, viewport: { width: 1280, height: 768 }, actionTimeout: 15_000 });
test.beforeEach(async ({ page, request }) => {
  const app = await request.get(process.env.SKADI_URL!);
  test.skip(
    !(await app.text()).includes('/@vite/client'),
    'Requires the development canvas inspector'
  );
  page.on('pageerror', (error) => console.error('Skadi browser error:', error.message));
});
const username = () => 'U' + randomBytes(5).toString('hex');
const frey = () => process.env.FREY_URL!.replace(/\/$/, '') + '/v2/common.Frey/';

async function state(page: Page) {
  return page.evaluate(
    async (path) => {
      const { store } = await import(path);
      const value = store.redux.getState();
      return {
        matchId: value.currentMatchId,
        playerId: value.auth?.playerId,
        hand: value.currentRound.hand,
        people: value.playersDataCache,
      };
    },
    await skadiStoreModule(page)
  );
}

test('guests enter the common lobby as NoName, keep settings and resume the same AI game after reload without Frey calls', async ({
  page,
}) => {
  test.setTimeout(120_000);
  const identityRequests: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('/common.Frey/')) identityRequests.push(request.url());
  });
  await page.goto(process.env.SKADI_URL!);
  await expect(
    authUi(page).getByRole('button', { name: 'Play anonymously', exact: true })
  ).toBeVisible({ timeout: 30_000 });
  await authUi(page).getByRole('button', { name: 'Play anonymously', exact: true }).click();
  await interfaceScreen(page, 'lobby');
  await expect(
    canvasUi(page).getByRole('button', { name: 'Play with AI', exact: true })
  ).toBeVisible();
  await expect(canvasUi(page).getByRole('log', { name: 'Lobby chat', exact: true })).toHaveCount(0);
  await expect(canvasUi(page).getByLabel('Message', { exact: true })).toHaveCount(0);
  await expect(canvasUi(page).getByRole('button', { name: 'NoName', exact: true })).toBeVisible();
  await expect(canvasUi(page).getByRole('button', { name: 'NoName', exact: true })).toBeDisabled();
  expect(
    (await canvasUi(page).all()).some((control) =>
      ['coin-count', 'ticket-SILVER', 'ticket-GOLD', 'characters-open', 'player-rating'].includes(
        control.name
      )
    )
  ).toBe(false);
  expect(await page.evaluate(() => window.__skadiUi.state().selected)).toBe('female1');
  const guest = await page.evaluate(() => JSON.parse(localStorage.getItem('skadi.guest')!));
  expect(guest.personId).toBeLessThan(-1_000_000);
  await page.screenshot({ path: test.info().outputPath('guest-lobby.png') });
  await canvasUi(page).getByRole('button', { name: 'Play with AI', exact: true }).click();
  await expect(
    canvasUi(page).getByRole('button', { name: 'Ready to play', exact: true })
  ).toBeVisible({ timeout: 30_000 });
  await canvasUi(page).getByRole('button', { name: 'Ready to play', exact: true }).click();
  await expect.poll(async () => (await state(page)).hand.length).toBeGreaterThanOrEqual(13);
  const initial = await state(page);
  await expect
    .poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('skadi.guest')!).matchId))
    .toBe(initial.matchId);
  await canvasUi(page).getByRole('button', { name: 'Settings', exact: true }).click();
  await canvasUi(page).getByRole('button', { name: 'Music: on', exact: true }).click();
  const preferences = await page.evaluate(() => localStorage.getItem('skadi.audio'));
  expect(JSON.parse(preferences!).music).toBe(false);
  await page.reload();
  await expect
    .poll(async () => (await state(page)).matchId, { timeout: 30_000 })
    .toBe(initial.matchId);
  await expect.poll(async () => (await state(page)).hand.length).toBeGreaterThanOrEqual(13);
  const restored = await state(page);
  expect(restored.playerId).toBe(guest.personId);
  expect(restored.people[guest.personId]).toMatchObject({
    title: 'NoName',
    characterId: 'female1',
  });
  await expect(canvasUi(page).getByRole('status', { name: 'Loading…', exact: true })).toBeHidden({
    timeout: 30_000,
  });
  expect(await page.evaluate(() => localStorage.getItem('skadi.audio'))).toBe(preferences);
  expect(identityRequests).toEqual([]);
  await page.screenshot({ path: test.info().outputPath('guest-game-restored.png') });
});

test('code accounts register once, log in on another device and upgrade in place after email confirmation', async ({
  page,
  browser,
  request,
}) => {
  test.setTimeout(180_000);
  const [existing] = await createTestAccounts(request, 1);
  const taken = username();
  await expect(
    await request.post(frey() + 'RegisterCodeAccount', { data: { username: taken } })
  ).toBeOK();
  await page.goto(process.env.SKADI_URL!);
  await expect(authUi(page).getByRole('tab', { name: 'Register', exact: true })).toBeVisible({
    timeout: 30_000,
  });
  await authUi(page).getByRole('tab', { name: 'Register', exact: true }).click();
  await authUi(page).getByLabel('Username', { exact: true }).fill(taken.toLowerCase());
  await authUi(page).getByRole('button', { name: 'Confirm', exact: true }).click();
  await expect(
    authUi(page).getByText('This username is already taken. Choose another one.', { exact: true })
  ).toBeVisible();
  const name = username();
  await authUi(page).getByLabel('Username', { exact: true }).fill(name);
  await authUi(page).getByRole('button', { name: 'Confirm', exact: true }).click();
  await expect(authUi(page).getByLabel('Your code phrase', { exact: true })).toBeVisible();
  await expect(authUi(page).getByRole('tab', { name: 'Register', exact: true })).toHaveAttribute(
    'aria-selected',
    'true'
  );
  await expect(
    authUi(page).getByRole('tab', { name: 'Log in with email', exact: true })
  ).toBeDisabled();
  await expect(
    authUi(page).getByRole('tab', { name: 'Log in with code phrase', exact: true })
  ).toBeDisabled();
  await expect(
    authUi(page).getByRole('button', { name: 'Play anonymously', exact: true })
  ).toBeHidden();
  const phrase = await authUi(page).getByLabel('Your code phrase', { exact: true }).inputValue();
  expect(phrase).toMatch(/^CID\d+-[a-f0-9]{5}-[a-f0-9]{13}$/);
  const personId = Number(phrase.match(/^CID(\d+)-/)![1]);
  const registeredAuth = await (
    await request.post(frey() + 'AuthorizeCodePhrase', { data: { passphrase: phrase } })
  ).json();
  const registeredIdentity = await request.post(frey() + 'Me', {
    data: {},
    headers: {
      'X-Current-Person-Id': String(personId),
      'X-Auth-Token': registeredAuth.authToken,
    },
  });
  await expect(registeredIdentity).toBeOK();
  expect((await registeredIdentity.json()).codeAccount).toBe(true);
  await page.evaluate(() => history.back());
  await expect(authUi(page).getByLabel('Your code phrase', { exact: true })).toHaveValue(phrase);
  await page.screenshot({ path: test.info().outputPath('code-phrase-created.png') });
  await authUi(page)
    .getByRole('button', { name: 'I saved my code phrase. Continue', exact: true })
    .click();
  await finishWelcome(page);
  await interfaceScreen(page, 'home');
  await expect(
    canvasUi(page).getByRole('button', { name: 'Complete registration', exact: true })
  ).toBeVisible();
  await page.evaluate(() => history.back());
  await expect(
    canvasUi(page).getByRole('button', { name: 'Common lobby', exact: true })
  ).toBeVisible();
  await expect(authUi(page).getByLabel('Your code phrase', { exact: true })).toBeHidden();
  await page.reload();
  await interfaceScreen(page, 'home');
  expect(
    (await canvasUi(page).all()).some(
      (control) => control.value === phrase || control.text === phrase
    )
  ).toBe(false);
  const otherDevice = await addonContext(
    browser,
    { viewport: { width: 1280, height: 768 } },
    false
  );
  try {
    const other = await otherDevice.newPage();
    await other.goto(process.env.SKADI_URL!);
    await expect(
      authUi(other).getByRole('tab', { name: 'Log in with code phrase', exact: true })
    ).toBeVisible({ timeout: 30_000 });
    await authUi(other).getByRole('tab', { name: 'Log in with code phrase', exact: true }).click();
    await expect(authUi(other).getByLabel('Email', { exact: true })).toBeHidden();
    await expect(authUi(other).getByLabel('Password', { exact: true })).toBeHidden();
    await authUi(other).getByLabel('Code phrase', { exact: true }).fill(phrase);
    await expect(authUi(other).getByLabel('Code phrase', { exact: true })).toHaveValue(phrase);
    await authUi(other).getByRole('button', { name: 'Log in', exact: true }).click();
    await interfaceScreen(other, 'home');
    await expect(canvasUi(other).getByRole('button', { name, exact: true })).toBeVisible();
    const codeAuthResponse = await request.post(frey() + 'AuthorizeCodePhrase', {
      data: { passphrase: phrase },
    });
    await expect(codeAuthResponse).toBeOK();
    const codeAuth = await codeAuthResponse.json();
    expect(codeAuth.personId).toBe(personId);
    const headers = { 'X-Current-Person-Id': String(personId), 'X-Auth-Token': codeAuth.authToken };
    const wallet = await (
      await request.post(frey() + 'GetOnlineAccount', { data: {}, headers })
    ).json();
    const characters = await (
      await request.post(frey() + 'GetOnlineCharacters', { data: {}, headers })
    ).json();
    const opened = otherDevice.waitForEvent('page');
    await canvasUi(other)
      .getByRole('button', { name: 'Complete registration', exact: true })
      .click();
    const upgrade = await opened;
    await upgrade.waitForURL('**/profile/complete');
    const email = upgrade.getByTestId('forseti-signup-email');
    const password = upgrade.getByTestId('forseti-signup-password');
    await expect(email).toHaveValue('');
    await expect(password).toHaveValue('');
    await expect(email).toHaveAttribute('required', '');
    await expect(password).toHaveAttribute('required', '');
    await email.fill(existing.email);
    await password.fill('Full-account-password-123!');
    await upgrade.getByTestId('forseti-signup-title').fill('Full ' + name);
    await upgrade.getByTestId('forseti-signup-privacy-policy').check();
    await upgrade.getByTestId('forseti-signup-submit').click();
    await expect(
      upgrade.getByText('This email is already registered. Use another email.', { exact: true })
    ).toBeVisible();
    const newEmail = randomUUID() + '@test.invalid';
    await email.fill(newEmail);
    let confirmationPath: string | undefined;
    const captureConfirmation = async (dialog: Dialog) => {
      confirmationPath = dialog
        .message()
        .match(/\/profile\/complete\/confirm\/[a-f0-9]{64}\b/)?.[0];
      await dialog.accept();
    };
    upgrade.on('dialog', captureConfirmation);
    await upgrade.getByTestId('forseti-signup-submit').click();
    await expect(upgrade.getByTestId('forseti-signup-success')).toBeVisible();
    upgrade.off('dialog', captureConfirmation);
    confirmationPath ??= (await getLastMail()).match(
      /\/profile\/complete\/confirm\/[a-f0-9]{64}\b/
    )?.[0];
    expect(confirmationPath).toBeTruthy();
    const confirmation = new URL(confirmationPath!, process.env.FORSETI_URL).href;
    expect(new URL(confirmation).pathname).toMatch(/^\/profile\/complete\/confirm\//);
    expect(
      (
        await (
          await request.post(frey() + 'AuthorizeCodePhrase', { data: { passphrase: phrase } })
        ).json()
      ).personId
    ).toBe(personId);
    await upgrade.goto(confirmation);
    await expect(upgrade.getByTestId('forseti-confirm-success')).toBeVisible();
    const old = await request.post(frey() + 'AuthorizeCodePhrase', {
      data: { passphrase: phrase },
    });
    expect(old.ok()).toBe(false);
    const fullResponse = await request.post(frey() + 'Authorize', {
      data: { email: newEmail, password: 'Full-account-password-123!' },
    });
    await expect(fullResponse).toBeOK();
    const full = await fullResponse.json();
    expect(full.personId).toBe(personId);
    const fullHeaders = { ...headers, 'X-Auth-Token': full.authToken };
    expect(
      (await (await request.post(frey() + 'Me', { data: {}, headers: fullHeaders })).json())
        .codeAccount ?? false
    ).toBe(false);
    expect(
      await (
        await request.post(frey() + 'GetOnlineAccount', { data: {}, headers: fullHeaders })
      ).json()
    ).toEqual(wallet);
    expect(
      await (
        await request.post(frey() + 'GetOnlineCharacters', { data: {}, headers: fullHeaders })
      ).json()
    ).toEqual(characters);
    await page.context().clearCookies();
    await page.goto(process.env.SKADI_URL!);
    await authUi(page).getByLabel('Email', { exact: true }).fill(newEmail);
    await authUi(page).getByLabel('Password', { exact: true }).fill('Full-account-password-123!');
    await authUi(page).getByRole('button', { name: 'Log in', exact: true }).click();
    await interfaceScreen(page, 'home');
    await expect(
      canvasUi(page).getByRole('button', { name: 'Complete registration', exact: true })
    ).toBeHidden();
  } finally {
    await otherDevice.close();
  }
});

test('guest registration occupies the Characters slot and opens the full Forseti signup in a new tab', async ({
  page,
  context,
}) => {
  test.setTimeout(60000);
  await page.goto(process.env.SKADI_URL!);
  const anonymous = authUi(page).getByRole('button', { name: 'Play anonymously', exact: true });
  await expect(anonymous).toBeVisible({ timeout: 30000 });
  await anonymous.click();
  await interfaceScreen(page, 'lobby');
  const guest = await page.evaluate(() => localStorage.getItem('skadi.guest'));
  const registration = canvasUi(page).getByRole('button', { name: 'Register', exact: true });
  const bounds = await registration.boundingBox();
  expect(bounds).toMatchObject({ x: 1110, y: 14, width: 72, height: 72 });
  const opened = context.waitForEvent('page');
  await registration.click();
  const signup = await opened;
  try {
    await signup.waitForURL(new URL('/profile/signup', process.env.FORSETI_URL).href);
    await expect(signup.getByTestId('forseti-signup-email')).toBeVisible();
    await expect(signup.getByTestId('forseti-signup-password')).toBeVisible();
    await expect(signup.getByTestId('forseti-signup-title')).toBeVisible();
    await interfaceScreen(page, 'lobby');
    expect(await page.evaluate(() => localStorage.getItem('skadi.guest'))).toBe(guest);
    await expect(
      canvasUi(page).getByRole('button', { name: 'NoName', exact: true })
    ).toBeDisabled();
  } finally {
    await signup.close();
  }
});
