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

import { readFileSync } from 'node:fs';
import { test, addonContext } from './utils/addon-test';
import { canvasUi, expect } from './utils/skadi-canvas';
import {
  clickInterface,
  interfaceControls,
  interfaceScreen,
  type ApplicationControl,
} from './utils/skadi-interface';
import { authUi, chooseLogin } from './utils/skadi-auth';
import { withScreenshotsOnTestFail } from './utils/screenshots';

withScreenshotsOnTestFail();
test.use({ addonEnabled: false, viewport: { width: 1280, height: 768 } });
test.skip(!process.env.MESSAGES_FIXTURE, 'Run bash Skadi/tests/messages.sh');

type Account = {
  role: string;
  email: string;
  password: string;
  personId: number;
  authToken: string;
};
const fixture: { accounts: Account[]; messageId: number } = process.env.MESSAGES_FIXTURE
  ? JSON.parse(readFileSync(process.env.MESSAGES_FIXTURE, 'utf8'))
  : { accounts: [], messageId: 0 };

function expectGiftRow(controls: ApplicationControl[], claimed: boolean) {
  const get = (name: string) => controls.find((control) => control.name === name)!;
  const detail = get('message-detail').bounds;
  expect(get('ticket-SILVER-label').text).toBe(claimed ? '2' : '0');
  expect(get('ticket-GOLD-label').text).toBe(claimed ? '1' : '0');
  expect(get('coin-count-label').text).toBe(claimed ? '3,125' : '3,000');
  expect(get('gem-count-label').text).toBe(claimed ? '7' : '0');
  const gifts = [
    ['coins', '125', 'coin.svg'],
    ['gems', '7', 'gem.svg'],
    ['silver', '2', 'ticket-silver.svg'],
    ['gold', '1', 'ticket-gold.svg'],
  ];
  const boxes = gifts.map(([id, count, source]) => {
    const name = 'message-gift-' + id;
    const box = get(name);
    expect(box).toMatchObject({ visible: true, enabled: !claimed, alpha: claimed ? 0.5 : 1 });
    const image = get(name + '-image');
    expect(image.asset).toBe(source);
    expect(image.naturalWidth).toBeGreaterThan(0);
    const centerX = image.bounds.x + image.bounds.width / 2;
    const centerY = image.bounds.y + image.bounds.height / 2;
    expect(Math.abs(centerX - (box.bounds.x + box.bounds.width / 2))).toBeLessThan(2);
    expect(Math.abs(centerY - (box.bounds.y + box.bounds.height / 2))).toBeLessThan(2);
    expect(get(name + '-count').text).toBe(count);
    return box.bounds;
  });
  const first = boxes[0];
  const last = boxes[boxes.length - 1];
  expect(first.y).toBeGreaterThanOrEqual(detail.y);
  expect(first.y + first.height).toBeLessThanOrEqual(get('message-claim').bounds.y);
  const claim = get('message-claim').bounds;
  expect(claim.y + claim.height).toBeLessThanOrEqual(detail.y + detail.height + 1);
  for (let i = 1; i < boxes.length; i++) {
    expect(boxes[i].y).toBe(first.y);
    expect(boxes[i].x).toBeGreaterThan(boxes[i - 1].x + boxes[i - 1].width);
  }
  const rowCenter = (first.x + last.x + last.width) / 2;
  expect(Math.abs(rowCenter - (detail.x + detail.width / 2))).toBeLessThan(2);
}

// Case: ../testcases/skadi-110-messages.md
test('SKADI-110: Skadi player reads a system message and claims its complete gift once', async ({
  page,
  request,
  browser,
}, info) => {
  test.setTimeout(120000);
  const checkGifts = async (claimed: boolean) => {
    const detail = (await interfaceControls(page)).find(
      (control) => control.name === 'message-detail'
    )!.bounds;
    await page.mouse.move(detail.x + detail.width / 2, detail.y + detail.height / 2);
    await page.mouse.wheel(0, 10000);
    await expect(async () => expectGiftRow(await interfaceControls(page), claimed)).toPass({
      timeout: 5000,
    });
  };
  const player = fixture.accounts.find((account) => account.role === 'player')!;
  const admin = fixture.accounts.find((account) => account.role === 'admin')!;
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const inboxRequests: string[] = [];
  page.on('request', (outgoing) => {
    const method = new URL(outgoing.url()).pathname.split('/').pop()!;
    if (['GetOnlineMessages', 'GetOnlineUnreadCount', 'OpenOnlineMessage'].includes(method))
      inboxRequests.push(method);
  });
  async function rpc(account: Account, method: string, data = {}) {
    const response = await request.post(`${process.env.FREY_URL}/v2/common.Frey/${method}`, {
      headers: {
        'X-Current-Person-Id': String(account.personId),
        'X-Auth-Token': account.authToken,
      },
      data,
    });
    await expect(response).toBeOK();
    return response.json();
  }
  const other = fixture.accounts.find((account) => account.role === 'other')!;
  const offline = fixture.accounts.find((account) => account.role === 'offline')!;
  expect((await rpc(offline, 'GetOnlineUnreadCount')).count ?? 0).toBe(0);
  expect((await rpc(other, 'GetOnlineUnreadCount')).count).toBe(1);
  await page.goto(process.env.SKADI_URL!);
  await chooseLogin(page);
  await authUi(page).getByLabel('Email', { exact: true }).fill(player.email);
  await authUi(page).getByLabel('Password', { exact: true }).fill(player.password);
  await clickInterface(page, 'login-submit');
  await interfaceScreen(page, 'home');
  await expect(canvasUi(page).getByRole('button', { name: 'Mail', exact: true })).toBeVisible();
  await expect
    .poll(
      async () =>
        (await interfaceControls(page)).find((control) => control.name === 'messages-unread-count')
          ?.text
    )
    .toBe('1');
  expect(inboxRequests).toEqual(['GetOnlineMessages']);
  await page.screenshot({ path: info.outputPath('messages-badge.png') });
  await clickInterface(page, 'messages-open');
  await interfaceScreen(page, 'messages');
  await expect(canvasUi(page).getByRole('heading', { name: 'Mail', exact: true })).toBeVisible();
  const purpose = canvasUi(page).getByText('Server notifications and messages', { exact: true });
  await expect(purpose).toBeVisible();
  await expect(purpose).toBeInViewport();
  const inbox = await interfaceControls(page);
  const placeholder = inbox.find((control) => control.name === 'message-placeholder')!;
  expect(placeholder.asset).toBe('mail.svg');
  expect(placeholder.alpha).toBeGreaterThan(0);
  expect(placeholder.alpha).toBeLessThan(0.3);
  expect(placeholder.bounds.width).toBeGreaterThan(200);
  await page.screenshot({ path: info.outputPath('messages-empty-pane.png') });
  expect(inbox.some((control) => control.name === 'messages-refresh')).toBe(false);
  expect(inbox.some((control) => control.name.startsWith('message-preview-text-'))).toBe(false);
  expect(
    inbox.find((control) => control.name === 'message-subject-' + fixture.messageId)
  ).toMatchObject({ fontSize: 20, fontWeight: 'bold' });
  expect(
    inbox.find((control) => control.name === 'message-date-' + fixture.messageId)?.text
  ).toBeTruthy();
  await clickInterface(page, 'message-preview-' + fixture.messageId);
  await expect(
    canvasUi(page).getByRole('button', { name: 'Claim all gifts', exact: true })
  ).toBeVisible();
  const controls = await interfaceControls(page);
  expect(
    controls.find((control) => control.name === 'message-image-5') ??
      controls.find((control) => control.name.startsWith('message-image-'))
  ).toBeTruthy();
  expect(controls.find((control) => control.text === 'Welcome to the café')?.fontWeight).toBe(
    'bold'
  );
  const detail = controls.find((control) => control.name === 'message-detail')!;
  const list = controls.find((control) => control.name === 'messages-list')!;
  expect(controls.find((control) => control.name === 'message-sent-at')?.text).toContain('Expires');
  expect(placeholder.bounds.x + placeholder.bounds.width / 2).toBeCloseTo(
    detail.bounds.x + detail.bounds.width / 2,
    0
  );
  expect(placeholder.bounds.y + placeholder.bounds.height / 2).toBeCloseTo(
    list.bounds.y + list.bounds.height / 2,
    0
  );
  expect(detail.bounds.x).toBeGreaterThan(list.bounds.x + list.bounds.width);
  await checkGifts(false);
  expect((await rpc(player, 'GetOnlineUnreadCount')).count ?? 0).toBe(0);
  expect((await rpc(player, 'GetOnlineAccount')).coins).toBe(3000);
  await page.screenshot({ path: info.outputPath('messages-desktop.png') });
  await page.setViewportSize({ width: 896, height: 414 });
  await expect(purpose).toBeInViewport();
  await expect(
    canvasUi(page).getByRole('button', { name: 'Claim all gifts', exact: true })
  ).toBeVisible();
  await checkGifts(false);
  await page.screenshot({ path: info.outputPath('messages-landscape.png') });
  await clickInterface(page, 'message-claim');
  await expect(
    canvasUi(page).getByRole('button', { name: 'Gifts claimed', exact: true })
  ).toBeDisabled();
  await checkGifts(true);
  expect(await rpc(player, 'GetOnlineAccount')).toMatchObject({
    coins: 3125,
    silverTickets: 2,
    goldTickets: 1,
  });
  expect((await rpc(player, 'GetOnlineCharacters')).gems).toBe(7);
  await Promise.all([
    rpc(player, 'ClaimOnlineMessage', { messageId: fixture.messageId }),
    rpc(player, 'ClaimOnlineMessage', { messageId: fixture.messageId }),
  ]);
  expect((await rpc(player, 'GetOnlineAccount')).coins).toBe(3125);
  expect((await rpc(player, 'GetOnlineCharacters')).gems).toBe(7);
  expect((await rpc(other, 'GetOnlineUnreadCount')).count).toBe(1);
  await page.setViewportSize({ width: 1280, height: 768 });
  await clickInterface(page, 'menu-back');
  await interfaceScreen(page, 'home');
  expect(
    (await interfaceControls(page)).some((control) => control.name === 'messages-unread-count')
  ).toBe(false);
  await clickInterface(page, 'messages-open');
  await interfaceScreen(page, 'messages');
  await clickInterface(page, 'message-preview-' + fixture.messageId);
  await checkGifts(true);
  expect(inboxRequests).toEqual(['GetOnlineMessages', 'OpenOnlineMessage']);
  await page.reload();
  await interfaceScreen(page, 'home');
  await clickInterface(page, 'messages-open');
  await interfaceScreen(page, 'messages');
  await clickInterface(page, 'message-preview-' + fixture.messageId);
  await expect(
    canvasUi(page).getByRole('button', { name: 'Gifts claimed', exact: true })
  ).toBeDisabled();
  await checkGifts(true);
  expect(inboxRequests).toEqual([
    'GetOnlineMessages',
    'OpenOnlineMessage',
    'GetOnlineMessages',
    'OpenOnlineMessage',
  ]);
  await page.screenshot({ path: info.outputPath('messages-claimed.png') });
  expect(errors).toEqual([]);

  const administrator = await addonContext(browser, undefined, false);
  try {
    const adminPage = await administrator.newPage();
    await adminPage.setViewportSize({ width: 1280, height: 1600 });
    await adminPage.goto(`${process.env.FORSETI_URL}/profile/login`);
    await adminPage.getByTestId('forseti-login-email').fill(admin.email);
    await adminPage.getByTestId('forseti-login-password').fill(admin.password);
    await adminPage.getByTestId('forseti-login-submit').click();
    await expect(adminPage.getByTestId('forseti-owned-events-page')).toBeVisible();
    await expect(adminPage.locator('a[href="/messages"]')).toHaveCount(0);
    await adminPage.goto(`${process.env.FORSETI_URL}/messages`);
    await expect(adminPage.getByTestId('forseti-messages-page')).toBeVisible();
    const expiration = adminPage.getByTestId('message-expiration');
    await expect(expiration).toHaveValue('0');
    await expect(expiration.locator('option')).toHaveText([
      'No expiration',
      '1 day',
      '3 days',
      '7 days',
      '15 days',
      '30 days',
    ]);
    await expiration.selectOption('7');
    await adminPage.getByRole('button', { name: /^Little Sparrow news/ }).click();
    await expect(adminPage.getByTestId('sent-message')).toContainText('Expiration');
    await expect(adminPage.getByTestId('sent-message')).toContainText('Coins: 125');
    await expect(
      adminPage.getByTestId('sent-message').getByAltText('A wishing crystal')
    ).toBeVisible();
    await expect(adminPage.getByTestId('message-send')).toBeDisabled();
    await adminPage.screenshot({ path: info.outputPath('messages-admin.png'), fullPage: true });
  } finally {
    await administrator.close();
  }
  await page.goto(`${process.env.FORSETI_URL}/messages`);
  await expect(page.getByTestId('forseti-owned-events-page')).toBeVisible();
  await expect(page.getByTestId('forseti-messages-page')).toHaveCount(0);
});
