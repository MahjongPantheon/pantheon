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
import { PlayersGetMyEventsResponse } from '../../Common/tsclients/proto/mimir.pb';
import { canvasUi, expect } from './utils/skadi-canvas';
import { clickInterface, interfaceControls, interfaceScreen } from './utils/skadi-interface';
import { withScreenshotsOnTestFail } from './utils/screenshots';

withScreenshotsOnTestFail();

test('event lobby availability follows registrations and its list fits smaller scales', async ({
  page,
  request,
}, info) => {
  test.setTimeout(90000);
  const [person] = await createTestAccounts(request, 1);
  const available = PlayersGetMyEventsResponse.initialize({
    events: Array.from({ length: 20 }, (_, index) => ({
      id: index + 1,
      title: `Event lobby ${index + 1}`,
      description: '',
      isOnline: true,
      platformId: 'PLATFORM_TYPE_PANTHEON',
    })),
  });
  let response = PlayersGetMyEventsResponse.initialize({
    events: [
      { ...available.events[0], isOnline: false },
      { ...available.events[1], platformId: 'PLATFORM_TYPE_MAHJONGSOUL' },
    ],
  });
  let failure = false;
  await page.route('**/common.Mimir/GetMyEvents', (route) =>
    failure
      ? route.fulfill({ status: 503 })
      : route.fulfill({
          contentType: 'application/protobuf',
          body: Buffer.from(PlayersGetMyEventsResponse.encode(response)),
        })
  );
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(process.env.SKADI_URL!);
  await interfaceScreen(page, 'login');
  await chooseLogin(page);
  await authUi(page).getByLabel('Email', { exact: true }).fill(person.email);
  await authUi(page).getByLabel('Password', { exact: true }).fill(person.password);
  await clickInterface(page, 'login-submit');
  await interfaceScreen(page, 'home');
  const eventButton = canvasUi(page).getByRole('button', { name: 'Event lobbies', exact: true });
  await expect(eventButton).toBeDisabled();
  const disabled = await eventButton.boundingBox();
  await page.mouse.click(disabled.x + disabled.width / 2, disabled.y + disabled.height / 2);
  await interfaceScreen(page, 'home');
  expect((await interfaceControls(page)).some((control) => control.name === 'events-panel')).toBe(
    false
  );
  failure = true;
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(canvasUi(page).getByRole('alert')).toContainText('Unable to load event lobbies', {
    timeout: 20_000,
  });
  await expect(eventButton).toBeDisabled();
  failure = false;
  response = available;
  await clickInterface(page, 'events-retry');
  await expect(eventButton).toBeEnabled();
  await clickInterface(page, 'event-lobbies');
  await interfaceScreen(page, 'events');
  for (const width of [1280, 640]) {
    await page.setViewportSize({ width, height: width === 1280 ? 800 : 420 });
    await page.evaluate(() => window.__skadiUi.frame());
    await expect
      .poll(async () => {
        const current = await interfaceControls(page);
        const first = current.find((control) => control.name === 'event-1')!.bounds;
        const second = current.find((control) => control.name === 'event-2')!.bounds;
        return second.y - first.y - first.height;
      })
      .toBeCloseTo((16 * width) / 1280, 0);
    const controls = await interfaceControls(page);
    const list = controls.find((control) => control.name === 'events-list')!;
    const first = controls.find((control) => control.name === 'event-1')!;
    const second = controls.find((control) => control.name === 'event-2')!;
    expect(list.metadata?.contentPadding).toBe(16);
    expect(first.bounds.x - list.bounds.x).toBeGreaterThanOrEqual((16 * width) / 1280 - 1);
    expect(second.bounds.y - first.bounds.y - first.bounds.height).toBeCloseTo(
      (16 * width) / 1280,
      0
    );
    await page.evaluate(() => window.__skadiUi.scroll('events-list', 1));
    await page.evaluate(() => window.__skadiUi.frame());
    await expect(
      canvasUi(page).getByRole('button', { name: 'Event lobby 20', exact: true })
    ).toBeVisible();
    await page.screenshot({ path: info.outputPath(`event-list-${width}.png`) });
    await page.evaluate(() => window.__skadiUi.scroll('events-list', 0));
  }
  await clickInterface(page, 'event-1');
  await interfaceScreen(page, 'lobby');
  await clickInterface(page, 'menu-back');
  await interfaceScreen(page, 'events');
  await expect(
    canvasUi(page).getByRole('button', { name: 'Event lobby 1', exact: true })
  ).toBeVisible();
  response = PlayersGetMyEventsResponse.initialize({ events: [] });
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await interfaceScreen(page, 'home');
  await expect(eventButton).toBeDisabled();
});
