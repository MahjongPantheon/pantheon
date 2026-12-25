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
import { authUi, createReturningSkadiAccounts as createTestAccounts } from './utils/skadi-auth';
import { canvasUi, expect } from './utils/skadi-canvas';
import { interfaceScreen } from './utils/skadi-interface';
import { skadiStoreModule } from './utils/skadi-hud';

test.use({ reducedMotion: 'reduce', viewport: { width: 1280, height: 800 } });

test('all lobby error popups expire after five seconds and identical failures restart the deadline', async ({
  page,
  request,
}) => {
  const [person] = await createTestAccounts(request, 1);
  await page.goto(process.env.SKADI_URL!);
  await authUi(page).getByLabel('Email', { exact: true }).fill(person.email);
  await authUi(page).getByLabel('Password', { exact: true }).fill(person.password);
  await authUi(page).getByRole('button', { name: 'Log in', exact: true }).click();
  await interfaceScreen(page, 'home');
  const storePath = await skadiStoreModule(page);
  const fail = async (failureType: string) => {
    await page.evaluate(
      async ({ path, type }) => {
        const { store } = await import(path);
        store.dispatch({ type });
      },
      { path: storePath, type: failureType }
    );
    await page.evaluate(() => window.__skadiUi.frame());
  };
  await page.clock.install();
  await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 1000));
  for (const [type, message] of [
    ['INGRESS_MATCHMAKING_FAILED', 'Failed to request matchmaking'],
    ['INGRESS_CHAT_LOBBY_FAILED', 'Failed to send chat message to lobby'],
    ['INGRESS_ENTER_LOBBY_FAILED', 'Failed to enter lobby'],
    ['INGRESS_EXIT_LOBBY_FAILED', 'Failed to exit lobby'],
  ]) {
    const notice = canvasUi(page).getByRole('alert', { name: message, exact: true });
    await fail(type);
    await expect(notice).toBeVisible();
    await page.clock.runFor(4999);
    await expect(notice).toBeVisible();
    await page.clock.runFor(1);
    await page.evaluate(() => window.__skadiUi.frame());
    await expect(notice).toBeHidden();
  }
  const notice = canvasUi(page).getByRole('alert', {
    name: 'Failed to request matchmaking',
    exact: true,
  });
  await fail('INGRESS_MATCHMAKING_FAILED');
  await page.clock.runFor(3000);
  await fail('INGRESS_MATCHMAKING_FAILED');
  await page.clock.runFor(2000);
  await expect(notice).toBeVisible();
  await page.clock.runFor(2999);
  await expect(notice).toBeVisible();
  await page.clock.runFor(1);
  await page.evaluate(() => window.__skadiUi.frame());
  await expect(notice).toBeHidden();
  expect(
    await page.evaluate(async (path) => {
      const { store } = await import(path);
      return store.redux.getState().lobbyEnterError;
    }, storePath)
  ).toBeTruthy();
});

test('profile request errors share the popup timeout', async ({ page, request }) => {
  const [person] = await createTestAccounts(request, 1);
  await page.route('**/common.Mimir/GetGamingProfile', (route) =>
    route.fulfill({
      status: 503,
      contentType: 'application/json',
      body: JSON.stringify({ code: 'unavailable', msg: 'test failure' }),
    })
  );
  await page.goto(process.env.SKADI_URL!);
  await authUi(page).getByLabel('Email', { exact: true }).fill(person.email);
  await authUi(page).getByLabel('Password', { exact: true }).fill(person.password);
  await authUi(page).getByRole('button', { name: 'Log in', exact: true }).click();
  await interfaceScreen(page, 'home');
  await page.clock.install();
  await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 1000));
  await canvasUi(page).getByRole('button', { name: 'NoName', exact: true }).click();
  const notice = canvasUi(page).getByRole('alert', {
    name: 'Unable to load gaming profile. Please try again.',
    exact: true,
  });
  await expect
    .poll(
      async () => {
        await page.clock.runFor(50);
        await page.evaluate(() => window.__skadiUi.frame());
        return notice.isVisible();
      },
      { timeout: 20_000, intervals: [0] }
    )
    .toBe(true);
  const retry = canvasUi(page).getByRole('button', { name: 'Retry', exact: true });
  await expect(retry).toBeVisible();
  await expect(canvasUi(page).getByText('Loading gaming profile…', { exact: true })).toBeHidden();
  await page.clock.runFor(4900);
  await expect(notice).toBeVisible();
  await page.clock.runFor(200);
  await page.evaluate(() => window.__skadiUi.frame());
  await expect(notice).toBeHidden();
  await expect(retry).toBeVisible();
  await page.clock.resume();
  await page.unroute('**/common.Mimir/GetGamingProfile');
  await retry.click();
  await expect(
    canvasUi(page).getByText('Your first completed game at Little Sparrow will appear here.', {
      exact: true,
    })
  ).toBeVisible();
  await expect(retry).toBeHidden();
});
