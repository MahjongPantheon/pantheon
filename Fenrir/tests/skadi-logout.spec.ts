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
import { authUi, chooseLogin, createReturningSkadiAccounts } from './utils/skadi-auth';
import { canvasUi, expect } from './utils/skadi-canvas';
import { interfaceScreen } from './utils/skadi-interface';
import { skadiStoreModule } from './utils/skadi-hud';

test.use({ viewport: { width: 1280, height: 768 }, reducedMotion: 'reduce' });

test('settings logout clears authentication, preserves preferences and stays logged out through Back', async ({
  page,
  context,
  request,
}) => {
  test.setTimeout(90_000);
  const [person] = await createReturningSkadiAccounts(request, 1);
  await page.goto(process.env.SKADI_URL!);
  await chooseLogin(page);
  await authUi(page).getByLabel('Email', { exact: true }).fill(person.email);
  await authUi(page).getByLabel('Password', { exact: true }).fill(person.password);
  await authUi(page).getByRole('button', { name: 'Log in', exact: true }).click();
  await interfaceScreen(page, 'home');
  const ui = canvasUi(page);
  await ui.getByRole('button', { name: 'Settings', exact: true }).click();
  await ui.getByRole('button', { name: 'Music: on', exact: true }).click();
  const audio = await page.evaluate(() => localStorage.getItem('skadi.audio'));
  const origin = await page.evaluate(() => performance.timeOrigin);
  await Promise.all([
    page.waitForEvent('domcontentloaded'),
    ui.getByRole('button', { name: 'Log out', exact: true }).click(),
  ]);
  await interfaceScreen(page, 'login');
  await expect(authUi(page).getByTestId('forseti-login-continue')).toBeVisible();
  expect(await page.evaluate(() => performance.timeOrigin)).not.toBe(origin);
  expect(
    (await context.cookies()).filter((cookie) => ['pid', 'auth', 'eid'].includes(cookie.name))
  ).toEqual([]);
  expect(await page.evaluate(() => localStorage.getItem('skadi.audio'))).toBe(audio);
  const marker = () => page.evaluate(() => JSON.stringify(history.state));
  for (let step = 0; step < 2; step++) {
    const before = await marker();
    await page.evaluate(() => history.back());
    await expect.poll(marker).not.toBe(before);
    await expect(authUi(page).getByTestId('forseti-login-continue')).toBeVisible();
    await expect(ui.getByRole('button', { name: person.title, exact: true })).toHaveCount(0);
  }
  await page.reload();
  await interfaceScreen(page, 'login');
  await expect(authUi(page).getByTestId('forseti-login-continue')).toBeVisible();
});

test('guest logout respects queue cancellation and active games, then resumes only on explicit anonymous play', async ({
  page,
  context,
}) => {
  test.setTimeout(120_000);
  await page.goto(process.env.SKADI_URL!);
  const anonymous = authUi(page).getByRole('radio', {
    name: "I'd like to play anonymously",
    exact: true,
  });
  await chooseLogin(page, 'guest');
  await interfaceScreen(page, 'lobby');
  const guestId = await page.evaluate(
    () => JSON.parse(localStorage.getItem('skadi.guest')!).personId
  );
  const modulePath = await skadiStoreModule(page);
  const ui = canvasUi(page);
  await page.evaluate(async (path) => {
    const { store } = await import(path);
    const state = store.redux.getState();
    store.dispatch({
      type: 'REPLAY_STATE',
      payload: { ...state, currentMatchId: 'logout-live-guard' },
    });
  }, modulePath);
  // The new match prepares table resources before it accepts pointer input.
  await interfaceScreen(page, 'lobby');
  await ui.getByRole('button', { name: 'Settings', exact: true }).click();
  await expect(ui.getByRole('dialog', { name: 'Game settings', exact: true })).toBeVisible();
  await expect(ui.getByRole('button', { name: 'Log out', exact: true })).toHaveCount(0);
  await ui.getByRole('button', { name: 'Close settings', exact: true }).click();
  await page.evaluate(async (path) => {
    const { store } = await import(path);
    const state = store.redux.getState();
    store.dispatch({
      type: 'REPLAY_STATE',
      payload: { ...state, currentMatchId: undefined, isWaitingForMatch: false },
    });
  }, modulePath);
  await interfaceScreen(page, 'home');
  await ui.getByRole('button', { name: 'Common lobby', exact: true }).click();
  await interfaceScreen(page, 'lobby');
  await page.evaluate(async (path) => {
    const { store } = await import(path);
    store.dispatch({
      type: 'REPLAY_STATE',
      payload: { ...store.redux.getState(), isWaitingForMatch: true },
    });
  }, modulePath);
  await ui.getByRole('button', { name: 'Settings', exact: true }).click();
  await ui.getByRole('button', { name: 'Log out', exact: true }).click();
  await expect(ui.getByRole('dialog', { name: 'Game settings', exact: true })).toBeHidden();
  await expect(ui.getByRole('button', { name: 'Stay in lobby', exact: true })).toBeVisible();
  await ui.getByRole('button', { name: 'Stay in lobby', exact: true }).click();
  await interfaceScreen(page, 'lobby');
  expect((await context.cookies()).find((cookie) => cookie.name === 'pid')?.value).toBe(
    String(guestId)
  );
  await ui.getByRole('button', { name: 'Settings', exact: true }).click();
  await ui.getByRole('button', { name: 'Log out', exact: true }).click();
  await Promise.all([
    page.waitForEvent('domcontentloaded'),
    ui.getByRole('button', { name: 'Leave lobby', exact: true }).click(),
  ]);
  await interfaceScreen(page, 'login');
  await expect(anonymous).toBeVisible();
  expect(
    (await context.cookies()).filter((cookie) => ['pid', 'auth'].includes(cookie.name))
  ).toEqual([]);
  expect(
    await page.evaluate(() => {
      const guest = JSON.parse(localStorage.getItem('skadi.guest')!);
      return { personId: guest.personId, autoLogin: guest.autoLogin };
    })
  ).toEqual({ personId: guestId, autoLogin: false });
  await page.reload();
  await interfaceScreen(page, 'login');
  await chooseLogin(page, 'guest');
  await interfaceScreen(page, 'lobby');
  expect((await context.cookies()).find((cookie) => cookie.name === 'pid')?.value).toBe(
    String(guestId)
  );
  expect(
    await page.evaluate(() => JSON.parse(localStorage.getItem('skadi.guest')!).autoLogin)
  ).not.toBe(false);
});
