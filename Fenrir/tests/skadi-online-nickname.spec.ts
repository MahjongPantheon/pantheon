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

import { randomUUID } from 'node:crypto';
import { test } from './utils/addon-test';
import { canvasUi, expect } from './utils/skadi-canvas';
import {
  authUi,
  finishWelcome,
  createReturningSkadiAccounts as createTestAccounts,
} from './utils/skadi-auth';
import { clickInterface, interfaceControls, interfaceScreen } from './utils/skadi-interface';
import { withScreenshotsOnTestFail } from './utils/screenshots';
import { skadiStoreModule } from './utils/skadi-hud';

withScreenshotsOnTestFail();
test.use({ addonEnabled: false, viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
const name = () => 'N' + randomUUID().replaceAll('-', '').slice(0, 10);
const frey = () => process.env.FREY_URL!.replace(/\/$/, '') + '/v2/common.Frey/';

test('confirmed accounts edit only their online nickname in an isolated Forseti modal', async ({
  page,
  request,
}) => {
  test.setTimeout(90000);
  const [person, other] = await createTestAccounts(request, 2);
  const authorize = async (account: typeof person) => {
    const response = await request.post(frey() + 'Authorize', {
      data: { email: account.email, password: account.password },
    });
    await expect(response).toBeOK();
    const identity = await response.json();
    return { 'X-Current-Person-Id': String(identity.personId), 'X-Auth-Token': identity.authToken };
  };
  const taken = name();
  await expect(
    await request.post(frey() + 'UpdateOnlineNickname', {
      headers: await authorize(other),
      data: { nickname: taken },
    })
  ).toBeOK();
  await page.goto(process.env.SKADI_URL!);
  await authUi(page).getByLabel('Email', { exact: true }).fill(person.email);
  await authUi(page).getByLabel('Password', { exact: true }).fill(person.password);
  await authUi(page).getByRole('button', { name: 'Log in', exact: true }).click();
  await interfaceScreen(page, 'home');
  await clickInterface(page, 'player-nickname');
  await interfaceScreen(page, 'profile');
  await clickInterface(page, 'change-nickname');
  const controls = await interfaceControls(page);
  const player = controls.find((item) => item.name === 'player-nickname')!.bounds;
  const edit = controls.find((item) => item.name === 'change-nickname')!.bounds;
  expect(edit.x).toBeGreaterThan(player.x + player.width);
  expect(edit.y).toBe(player.y);
  const dialog = page.getByRole('dialog', { name: 'Change nickname', exact: true });
  await expect(dialog).toBeVisible();
  const frame = page.frameLocator('dialog.skadiNicknameOverlay iframe');
  const input = frame.getByRole('textbox', { name: 'How do we call you?', exact: true });
  await expect(input).toBeEditable();
  expect(
    await frame.locator('.embeddedNickname-panel').evaluate((element) => ({
      top: element.getBoundingClientRect().top,
      margin: getComputedStyle(element).marginTop,
      border: getComputedStyle(element).borderTopWidth,
    }))
  ).toEqual({ top: 0, margin: '0px', border: '1px' });
  expect(new URL((await dialog.locator('iframe').getAttribute('src'))!).pathname).toBe(
    '/profile/nickname/embedded'
  );
  await expect(frame.locator('input')).toHaveCount(1);
  await expect(frame.getByRole('button')).toHaveCount(1);
  const alpha = await dialog.evaluate((element) => getComputedStyle(element).backgroundColor);
  expect(alpha).toMatch(/0\.7\)/);
  const tab = controls.find((item) => item.name === 'profile-tab-achievements')!.bounds;
  await page.mouse.click(tab.x + tab.width / 2, tab.y + tab.height / 2);
  await expect(canvasUi(page).getByRole('tab', { name: 'Games', exact: true })).toHaveAttribute(
    'aria-selected',
    'true'
  );
  await page.evaluate(() => {
    const iframe = document.querySelector<HTMLIFrameElement>('dialog iframe')!;
    window.postMessage(
      { type: 'pantheon.nickname.complete', nonce: new URL(iframe.src).searchParams.get('nonce') },
      location.origin
    );
  });
  await expect(dialog).toBeVisible();
  await input.fill(taken.toLowerCase());
  await frame.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(frame.getByRole('alert')).toHaveText('This nickname is already taken');
  await expect(dialog).toBeVisible();
  await page.screenshot({ path: test.info().outputPath('nickname-taken-modal.png') });
  const nickname = name();
  await input.fill(nickname);
  await frame.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect
    .poll(
      async () =>
        (await interfaceControls(page)).find((item) => item.name === 'player-nickname-label')?.text
    )
    .toBe(nickname);
  expect(
    await page.evaluate(
      async ({ path, id }) => {
        const { store } = await import(path);
        return store.redux.getState().playersDataCache[id].title;
      },
      { path: await skadiStoreModule(page), id: person.id }
    )
  ).toBe(nickname);
  const response = await request.post(frey() + 'GetPersonalInfo', {
    headers: await authorize(person),
    data: { ids: [person.id] },
  });
  await expect(response).toBeOK();
  const {
    people: [persisted],
  } = await response.json();
  expect(persisted.title).toBe(person.title);
  expect(persisted.nickname).toBe(nickname);
  await clickInterface(page, 'change-nickname');
  await expect(input).toHaveValue(nickname);
  await dialog.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(dialog).toBeHidden();
  await interfaceScreen(page, 'profile');
  await page.screenshot({ path: test.info().outputPath('nickname-updated-profile.png') });
});

test('code-phrase accounts cannot open the nickname editor before email confirmation', async ({
  page,
  request,
}) => {
  const nicknameFrames: string[] = [];
  page.on('request', (outgoing) => {
    if (new URL(outgoing.url()).pathname === '/profile/nickname/embedded')
      nicknameFrames.push(outgoing.url());
  });
  const response = await request.post(frey() + 'RegisterCodeAccount', {
    data: { username: name() },
  });
  await expect(response).toBeOK();
  const account = await response.json();
  await page.goto(process.env.SKADI_URL!);
  await authUi(page).getByRole('tab', { name: 'Log in with code phrase', exact: true }).click();
  await authUi(page).getByLabel('Code phrase', { exact: true }).fill(account.passphrase);
  await authUi(page).getByRole('button', { name: 'Log in', exact: true }).click();
  await finishWelcome(page);
  expect(nicknameFrames).toEqual([]);
  await interfaceScreen(page, 'home');
  await clickInterface(page, 'player-nickname');
  await interfaceScreen(page, 'profile');
  expect(
    (await interfaceControls(page)).some((item) => item.name === 'change-nickname' && item.visible)
  ).toBe(false);
  expect(await page.locator('dialog.skadiNicknameOverlay').count()).toBe(0);
  await expect(
    await request.post(frey() + 'UpdateOnlineNickname', {
      headers: {
        'X-Current-Person-Id': String(account.personId),
        'X-Auth-Token': account.authToken,
      },
      data: { nickname: name() },
    })
  ).not.toBeOK();
});

test('nickname previews stay local in development and compiled forms enforce authentication', async ({
  page,
}) => {
  const frontend = await page.request.get(process.env.FORSETI_URL!);
  await expect(frontend).toBeOK();
  const development = (await frontend.text()).includes('/@vite/client');
  const calls: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('/common.Frey/')) calls.push(request.url());
  });
  await page.goto(new URL('/screen-preview?embedded=1&screen=profile', process.env.SKADI_URL).href);
  await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
  await clickInterface(page, 'change-nickname');
  const dialog = page.getByRole('dialog', { name: 'Change nickname', exact: true });
  const frame = page.frameLocator('dialog.skadiNicknameOverlay iframe');
  await expect(
    frame.getByRole('textbox', { name: 'How do we call you?', exact: true })
  ).toHaveValue(development ? 'Preview player' : '');
  if (!development) {
    await expect(frame.getByRole('alert')).toHaveText('A confirmed email account is required.');
  }
  await expect(frame.getByRole('button', { name: 'Save', exact: true })).toBeDisabled();
  await dialog.getByRole('button', { name: 'Close', exact: true }).press('Enter');
  await expect(dialog).toBeHidden();
  await interfaceScreen(page, 'profile');
  if (development) expect(calls).toEqual([]);
  else {
    expect(calls.length).toBeGreaterThan(0);
    expect(calls.every((url) => new URL(url).pathname.endsWith('/GetLoginIdentity'))).toBe(true);
  }
});
