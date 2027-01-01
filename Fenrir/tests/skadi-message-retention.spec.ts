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
import { clickInterface, interfaceControls, interfaceScreen } from './utils/skadi-interface';
import { OnlineMessage, OnlineMessagesResponse } from '../../Common/tsclients/proto/frey.pb';

test('a claimed tournament prize starts its seven-day inbox deadline immediately', async ({
  page,
  request,
}) => {
  test.setTimeout(60_000);
  const [person] = await createReturningSkadiAccounts(request, 1);
  const message = OnlineMessage.initialize({
    id: 2000000000,
    subject: 'Tournament prize',
    body: 'Your tournament prize is attached.',
    sentAt: new Date().toISOString(),
    resources: { coins: 120, gems: 8, silverTickets: 2, goldTickets: 1 },
  });
  await page.route('**/common.Frey/GetOnlineMessages', (route) =>
    route.fulfill({
      contentType: 'application/protobuf',
      body: Buffer.from(
        OnlineMessagesResponse.encode({ messages: [{ ...message, body: '' }], nextBeforeId: 0 })
      ),
    })
  );
  await page.route('**/common.Frey/OpenOnlineMessage', (route) =>
    route.fulfill({
      contentType: 'application/protobuf',
      body: Buffer.from(OnlineMessage.encode({ ...message, read: true })),
    })
  );
  let claims = 0;
  await page.route('**/common.Frey/ClaimOnlineMessage', (route) => {
    claims++;
    return route.fulfill({
      contentType: 'application/protobuf',
      body: Buffer.from(
        OnlineMessage.encode({
          ...message,
          read: true,
          claimed: true,
          expiresAt: new Date(Date.now() + 7 * 86400000).toISOString(),
        })
      ),
    });
  });
  await page.goto(process.env.SKADI_URL!);
  await interfaceScreen(page, 'login');
  await chooseLogin(page);
  await authUi(page).getByLabel('Email', { exact: true }).fill(person.email);
  await authUi(page).getByLabel('Password', { exact: true }).fill(person.password);
  await clickInterface(page, 'login-submit');
  await interfaceScreen(page, 'home');
  await clickInterface(page, 'messages-open');
  await interfaceScreen(page, 'messages');
  await clickInterface(page, 'message-preview-' + message.id);
  await expect(
    canvasUi(page).getByRole('button', { name: 'Claim all gifts', exact: true })
  ).toBeVisible();
  await page.clock.install();
  await clickInterface(page, 'message-claim');
  await expect(
    canvasUi(page).getByRole('button', { name: 'Gifts claimed', exact: true })
  ).toBeDisabled();
  expect(claims).toBe(1);
  expect(
    (await interfaceControls(page)).find((control) => control.name === 'message-sent-at')?.text
  ).toContain('Expires');
  await page.clock.fastForward(7 * 86400000 + 1000);
  await expect(canvasUi(page).getByText('Tournament prize', { exact: true })).toHaveCount(0);
});
