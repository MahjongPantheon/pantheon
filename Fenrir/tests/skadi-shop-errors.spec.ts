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
import {
  authUi,
  chooseLogin,
  createReturningSkadiAccounts as createTestAccounts,
} from './utils/skadi-auth';
import { canvasUi, expect } from './utils/skadi-canvas';
import { interfaceScreen } from './utils/skadi-interface';
import { OnlineShopCollection } from '../../Common/tsclients/proto/frey.pb';
import { advanceSkadiTime, pauseSkadiTime } from './utils/skadi-clock';

test('item update errors hide after five seconds and repeated failures restart the timeout', async ({
  page,
  request,
  context,
}) => {
  test.setTimeout(60_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.install();
  await context.addCookies([
    { name: 'lng', value: 'en', domain: process.env.COOKIE_DOMAIN!, path: '/' },
  ]);
  const [person] = await createTestAccounts(request, 1);
  const shop = OnlineShopCollection.initialize({
    items: [
      { id: 'stick:classic', kind: 'riichiStick', price: 0 },
      { id: 'stick:fish', kind: 'riichiStick', price: 5 },
    ],
    ownedItemIds: ['stick:classic', 'stick:fish'],
    selectedItemIds: ['stick:classic'],
  });
  await page.route('**/common.Frey/GetOnlineShop', (route) =>
    route.fulfill({
      contentType: 'application/protobuf',
      body: Buffer.from(OnlineShopCollection.encode(shop)),
    })
  );
  let failures = 0;
  await page.route('**/common.Frey/SelectOnlineShopItems', async (route) => {
    failures++;
    await route.fulfill({ status: 503, json: { code: 'unavailable', msg: 'Try again' } });
  });
  await page.goto(process.env.SKADI_URL!);
  await chooseLogin(page);
  await authUi(page).getByLabel('Email', { exact: true }).fill(person.email);
  await authUi(page).getByLabel('Password', { exact: true }).fill(person.password);
  await authUi(page).getByRole('button', { name: 'Log in', exact: true }).click();
  await interfaceScreen(page, 'home');
  const ui = canvasUi(page);
  await ui.getByRole('button', { name: /^Wishing crystals:/ }).click();
  await interfaceScreen(page, 'shop');
  const item = ui.getByRole('button', { name: 'Use Jade fish', exact: true });
  await expect(item).toBeEnabled();
  await pauseSkadiTime(page);
  const notice = ui.getByRole('alert', {
    name: 'Unable to update this item. Please try again.',
    exact: true,
  });
  const frame = () => page.evaluate(() => window.__skadiUi.frame());
  const fail = async () => {
    await item.click();
    await expect
      .poll(
        async () => {
          await page.clock.runFor(50);
          await frame();
          return (await notice.all()).some((control) => control.visible);
        },
        { timeout: 20_000, intervals: [0] }
      )
      .toBe(true);
    await expect(item).toBeEnabled();
  };
  await fail();
  await advanceSkadiTime(page, 4900);
  await expect(notice).toBeVisible();
  await advanceSkadiTime(page, 200);
  await expect(notice).toBeHidden();

  await fail();
  await advanceSkadiTime(page, 3000);
  await fail();
  await advanceSkadiTime(page, 2000);
  await expect(notice).toBeVisible();
  await advanceSkadiTime(page, 2900);
  await expect(notice).toBeVisible();
  await advanceSkadiTime(page, 200);
  await expect(notice).toBeHidden();
  expect(failures).toBe(27);
});
