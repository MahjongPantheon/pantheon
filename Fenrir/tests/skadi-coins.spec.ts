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
import { canvasUi, expect } from './utils/skadi-canvas';
import { test } from './utils/addon-test';
import { withScreenshotsOnTestFail } from './utils/screenshots';
import { interfaceControls, interfaceScreen } from './utils/skadi-interface';
import { OnlineAccount, GetOnlineRatingsResponse } from '../../Common/tsclients/proto/frey.pb';

withScreenshotsOnTestFail();

test('SKADI-051: common-lobby account, coin artwork and refill states', async ({
  page,
  request,
}) => {
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 960, height: 720 });
  const [person] = await createTestAccounts(request, 1);
  await page.goto(process.env.SKADI_URL!);
  const development = (await page.locator('script[src*="/@vite/client"]').count()) > 0;
  await expect(authUi(page).getByTestId('forseti-login-continue')).toBeVisible({ timeout: 30000 });
  if (development) {
    await interfaceScreen(page, 'login');
    await expect
      .poll(
        async () =>
          (await interfaceControls(page)).find((control) => control.name === 'menu-background')
            ?.naturalWidth
      )
      .toBeGreaterThan(0);
  }
  await page.screenshot({ path: test.info().outputPath('skadi-login.png') });
  await chooseLogin(page);
  await authUi(page).getByLabel('Email', { exact: true }).fill(person.email);
  await authUi(page).getByLabel('Password', { exact: true }).fill(person.password);
  await authUi(page).getByRole('button', { name: 'Log in', exact: true }).click();
  const panel = canvasUi(page).getByRole('region', { name: 'Your café tab' });
  await expect(panel.getByRole('button', { name: 'Coins: 3,000', exact: true })).toBeVisible();
  const regularBadge = await panel
    .getByRole('button', { name: 'Coins: 3,000', exact: true })
    .boundingBox();
  await expect(panel.getByRole('button', { name: /^Coins:/ })).toHaveCount(1);
  await expect(panel.getByRole('button', { name: /Refill/ })).toHaveCount(0);
  if (development)
    await expect
      .poll(
        async () =>
          (await interfaceControls(page)).find((control) => control.name === 'coin-icon')
            ?.naturalWidth
      )
      .toBeGreaterThan(0);
  await page.screenshot({ path: test.info().outputPath('common-lobby-coins.png') });
  await page.reload();
  const coins = panel.getByRole('button', { name: 'Coins: 3,000', exact: true });
  await expect(coins).toBeVisible();
  await coins.click();
  await interfaceScreen(page, 'shop');
  await expect(
    canvasUi(page).getByRole('tab', { name: 'Magic tools', exact: true })
  ).toHaveAttribute('aria-selected', 'true');
  await page.evaluate(() => history.back());
  await interfaceScreen(page, 'home');
  await panel.getByRole('button', { name: 'Wishing crystals: 0', exact: true }).click();
  await interfaceScreen(page, 'shop');
  await expect(
    canvasUi(page).getByRole('tab', { name: 'Riichi sticks', exact: true })
  ).toHaveAttribute('aria-selected', 'true');
  await page.evaluate(() => history.back());
  await interfaceScreen(page, 'home');

  // Persistence and the real refill RPC are covered by Frey's integration suite.
  // These controlled responses cover browser eligibility, expiry, and errors.
  let account: OnlineAccount = {
    welcomeCompleted: true,
    rating: { personId: person.id, rating: 567.125, rank: 'ADVANCED' },
    silverTickets: 0,
    goldTickets: 0,
    coins: 0,
    canRefillCoins: true,
    nextCoinRefillAt: 0,
  };
  const accountResponse = () => ({
    contentType: 'application/protobuf',
    body: Buffer.from(OnlineAccount.encode(account)),
  });
  await page.route('**/common.Frey/GetOnlineAccount', (route) => route.fulfill(accountResponse()));
  await page.route('**/common.Mimir/GetGamingRatings', (route) =>
    route.fulfill({
      contentType: 'application/protobuf',
      body: Buffer.from(GetOnlineRatingsResponse.encode({ ratings: [account.rating] })),
    })
  );
  let attempts = 0;
  await page.route('**/common.Frey/RefillOnlineCoins', async (route) => {
    attempts++;
    if (attempts === 1) {
      await route.fulfill({ status: 503, json: { code: 'unavailable', msg: 'Try again' } });
      return;
    }
    account = {
      ...account,
      coins: 1000,
      canRefillCoins: false,
      nextCoinRefillAt: Date.now() + 86_400_000,
    };
    await route.fulfill(accountResponse());
  });
  await page.reload();
  const zeroCoins = panel.getByRole('button', { name: 'Coins: 0', exact: true });
  const refill = panel.getByRole('button', { name: 'Refill 1,000 coins', exact: true });
  await expect(zeroCoins).toBeEnabled();
  await expect(zeroCoins).toHaveText('0');
  await expect(panel.getByText('Refill', { exact: true })).toHaveCount(0);
  expect((await zeroCoins.boundingBox()).width).toBeCloseTo(regularBadge.width, 0);
  if (development) {
    const controls = await interfaceControls(page);
    const row = [
      'player-nickname',
      'ticket-SILVER',
      'ticket-GOLD',
      'coin-count',
      'characters-open',
    ];
    for (let index = 1; index < row.length; index++) {
      const previous = controls.find((control) => control.name === row[index - 1])!.bounds;
      const current = controls.find((control) => control.name === row[index])!.bounds;
      expect(current.x).toBeGreaterThan(previous.x + previous.width);
    }
    expect(controls.find((control) => control.name === 'refill-coins')).toBeUndefined();
    expect(controls.find((control) => control.name === 'coin-count-plus')).toBeUndefined();
  }
  await page.screenshot({ path: test.info().outputPath('zero-balance-refill.png') });
  await zeroCoins.click();
  await interfaceScreen(page, 'shop');
  expect(attempts).toBe(0);
  await expect(refill).toBeEnabled();
  await page.screenshot({ path: test.info().outputPath('shop-free-refill.png') });
  await refill.click();
  await expect(canvasUi(page).getByRole('alert')).toContainText('Unable to refill coins');
  await expect(refill).toBeEnabled();
  await refill.click();
  await expect(panel.getByRole('button', { name: 'Coins: 1,000', exact: true })).toBeVisible();
  await expect(refill).toHaveCount(0);
  if (development)
    expect(
      (await interfaceControls(page)).some((control) => control.name === 'coin-count-plus')
    ).toBe(false);
  await expect(canvasUi(page).getByRole('alert')).toHaveCount(0);
  expect(attempts).toBe(2);
  const refilledMessage =
    'Your balance was refilled. You can refill your coins only once a day and only if your balance reaches zero';
  const usedMessage =
    'You have already used your free refill today. Come back tomorrow or try getting coins by playing!';
  const notice = canvasUi(page).getByRole('status');
  await expect(notice).toHaveText(refilledMessage);
  await expect(notice).toBeInViewport();
  await page.screenshot({ path: test.info().outputPath('refill-success-notice.png') });

  account = {
    ...account,
    coins: 0,
    canRefillCoins: false,
    nextCoinRefillAt: Date.now() + 86_400_000,
  };
  await page.reload();
  await zeroCoins.click();
  await interfaceScreen(page, 'shop');
  await expect(refill).toBeEnabled();
  await refill.click();
  await expect(notice).toHaveText(usedMessage);
  await expect(panel.getByRole('button', { name: 'Coins: 0', exact: true })).toBeEnabled();
  expect(attempts).toBe(2);
  await page.screenshot({ path: test.info().outputPath('refill-cooldown.png') });
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(notice).toBeInViewport();
  await page.screenshot({ path: test.info().outputPath('refill-cooldown-small-landscape.png') });
  // Near expiry, the refreshed server response enables the next actual refill.
  account = { ...account, nextCoinRefillAt: Date.now() + 1500 };
  await page.reload();
  await zeroCoins.click();
  await interfaceScreen(page, 'shop');
  await expect(refill).toBeEnabled();
  account = { ...account, canRefillCoins: true };
  await expect
    .poll(
      async () => {
        if (attempts === 2) await refill.click();
        return attempts;
      },
      { timeout: 5000 }
    )
    .toBe(3);
  await expect(panel.getByRole('button', { name: 'Coins: 1,000', exact: true })).toBeVisible();
  await expect(notice).toHaveText(refilledMessage);

  // Fail a refresh after completion has been confirmed. A failed initial read
  // belongs to the welcome gate and cannot expose the wallet yet.
  account = { ...account, coins: 0, canRefillCoins: false, nextCoinRefillAt: Date.now() + 1500 };
  await page.reload();
  await zeroCoins.click();
  await interfaceScreen(page, 'shop');
  await expect(refill).toBeEnabled();
  await page.route('**/common.Frey/GetOnlineAccount', (route) =>
    route.fulfill({ status: 503, json: { code: 'unavailable', msg: 'Try again' } })
  );
  await expect(canvasUi(page).getByRole('alert')).toContainText('Unable to load your balance', {
    timeout: 20_000,
  });
  await page.unroute('**/common.Frey/GetOnlineAccount');
  await canvasUi(page).getByRole('button', { name: 'Retry', exact: true }).click();
  await expect(panel.getByRole('button', { name: 'Coins: 3,000', exact: true })).toBeVisible();
  await page.evaluate(() => history.back());
  await interfaceScreen(page, 'home');
  await page.setViewportSize({ width: 844, height: 390 });
  await canvasUi(page)
    .getByRole('button', { name: 'My team', exact: true })
    .scrollIntoViewIfNeeded();
  await expect(
    canvasUi(page).getByRole('button', { name: 'My team', exact: true })
  ).toBeInViewport();
  await canvasUi(page).getByRole('button', { name: 'Common lobby', exact: true }).click();
  await expect(
    canvasUi(page).getByRole('button', { name: 'Play with AI', exact: true })
  ).toBeInViewport();
});
