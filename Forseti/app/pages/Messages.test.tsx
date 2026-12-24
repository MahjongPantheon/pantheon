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

import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MantineProvider } from '@mantine/core';
import { OnlineMessage } from 'tsclients/proto/frey.pb';
import { auth, authCtx, PrivilegesLevel } from '../hooks/auth';
import { Messages } from './Messages';

const { api } = vi.hoisted(() => ({
  api: { getSentOnlineMessages: vi.fn(), sendOnlineMessage: vi.fn() },
}));
const i18n = {
  _t: (value: string) => value,
  _nt: (forms: string[], days: number) => forms[days === 1 ? 0 : 1].replace('%1', String(days)),
};
vi.mock('../hooks/api', () => ({ useApi: () => api }));
vi.mock('../hooks/i18n', () => ({ useI18n: () => i18n }));
vi.mock('wouter', () => ({ Redirect: () => <div>Redirected</div> }));
let container: HTMLDivElement;
let root: Root;
beforeEach(() => {
  vi.resetAllMocks();
  api.getSentOnlineMessages.mockResolvedValue({ messages: [], nextBeforeId: 0 });
  api.sendOnlineMessage.mockResolvedValue(
    OnlineMessage.initialize({
      id: 1,
      subject: 'News',
      body: 'Hello',
      sentAt: new Date().toISOString(),
      recipientCount: 2,
    })
  );
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
});
async function render(level = PrivilegesLevel.SUPERADMIN, loading = false) {
  await act(async () =>
    root.render(
      <MantineProvider env='test'>
        <authCtx.Provider value={{ ...auth, privilegesLevel: level, privilegesLoading: loading }}>
          <Messages />
        </authCtx.Provider>
      </MantineProvider>
    )
  );
}
async function type(testId: string, value: string) {
  const input = container.querySelector<HTMLInputElement | HTMLTextAreaElement>(
    `[data-testid="${testId}"]`
  )!;
  await act(async () => {
    Object.getOwnPropertyDescriptor(
      input instanceof HTMLTextAreaElement
        ? HTMLTextAreaElement.prototype
        : HTMLInputElement.prototype,
      'value'
    )!.set!.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}
async function click(testId: string) {
  await act(async () => container.querySelector<HTMLElement>(`[data-testid="${testId}"]`)!.click());
}
async function namedButton(text: string) {
  await act(async () =>
    Array.from(container.querySelectorAll('button'))
      .find((button) => button.textContent === text)!
      .click()
  );
}
async function draft() {
  await type('message-subject', 'News');
  await type('message-body', 'Hello');
  await click('message-confirm');
}

it('waits for privileges, redirects ordinary admins and fetches history only for superadmins', async () => {
  await render(PrivilegesLevel.NOBODY, true);
  expect(api.getSentOnlineMessages).not.toHaveBeenCalled();
  await render(PrivilegesLevel.ADMIN);
  expect(container.textContent).toContain('Redirected');
  await render();
  expect(api.getSentOnlineMessages).toHaveBeenCalledOnce();
  expect(container.querySelector<HTMLButtonElement>('[data-testid="message-send"]')!.disabled).toBe(
    true
  );
});

it('previews safe formatted text and images and sends the selected gifts to all Skadi accounts', async () => {
  await render();
  await draft();
  await type(
    'message-body',
    '**Bold** *Italic* __Underlined__\n![Picture](https://example.com/image.png)\n<script>bad()</script>'
  );
  await type('message-gift-coins', '123');
  expect(container.querySelector('img')?.src).toBe('https://example.com/image.png');
  expect(container.querySelector('script')).toBeNull();
  expect(container.textContent).toContain('<script>bad()</script>');
  await click('message-send');
  expect(api.sendOnlineMessage).toHaveBeenCalledWith(
    expect.objectContaining({
      subject: 'News',
      expiresInDays: 0,
      resources: { coins: 123, gems: 0, silverTickets: 0, goldTickets: 0 },
    })
  );
  expect(container.querySelector('[data-testid="sent-message"]')?.textContent).toContain('News');
  expect(container.querySelector<HTMLInputElement>('[data-testid="message-subject"]')!.value).toBe(
    ''
  );
});

it('retries a lost send response with the identical request and locks the submitted draft', async () => {
  api.sendOnlineMessage.mockRejectedValueOnce(new Error('Offline'));
  await render();
  await draft();
  const expiration = container.querySelector<HTMLSelectElement>(
    '[data-testid="message-expiration"]'
  )!;
  expect(Array.from(expiration.options, (option) => option.text)).toEqual([
    'No expiration',
    '1 day',
    '3 days',
    '7 days',
    '15 days',
    '30 days',
  ]);
  expect(expiration.value).toBe('0');
  await act(async () => {
    expiration.value = '15';
    expiration.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await click('message-send');
  const submitted = api.sendOnlineMessage.mock.calls[0][0];
  expect(submitted.expiresInDays).toBe(15);
  expect(expiration.disabled).toBe(true);
  expect(container.textContent).toContain('Offline');
  expect(
    container.querySelector<HTMLInputElement>('[data-testid="message-subject"]')!.disabled
  ).toBe(true);
  await click('message-send');
  expect(api.sendOnlineMessage.mock.calls[1][0]).toEqual(submitted);
  expect(expiration.value).toBe('0');
});

it('shows load and validation errors and allows correction after definitive server rejection', async () => {
  api.getSentOnlineMessages.mockRejectedValueOnce(new Error('History offline'));
  api.sendOnlineMessage.mockRejectedValueOnce(
    Object.assign(new Error('Invalid gift'), { code: 'malformed' })
  );
  await render();
  expect(container.textContent).toContain('History offline');
  await namedButton('Refresh');
  expect(container.textContent).not.toContain('History offline');
  await draft();
  await click('message-send');
  expect(container.textContent).toContain('Invalid gift');
  expect(
    container.querySelector<HTMLInputElement>('[data-testid="message-subject"]')!.disabled
  ).toBe(false);
});

it('loads more sent messages and opens their retained body and gifts', async () => {
  const item = OnlineMessage.initialize({
    id: 9,
    subject: 'Earlier',
    body: 'A **gift**',
    expiresAt: '2027-01-03T17:00:00Z',
    resources: { coins: 1, gems: 2, silverTickets: 3, goldTickets: 4 },
    sentAt: new Date().toISOString(),
  });
  api.getSentOnlineMessages
    .mockResolvedValueOnce({ messages: [item], nextBeforeId: 9 })
    .mockResolvedValueOnce({ messages: [{ ...item, id: 8, subject: 'Older' }], nextBeforeId: 0 });
  await render();
  await namedButton('Load more');
  expect(api.getSentOnlineMessages).toHaveBeenLastCalledWith(9);
  await act(async () =>
    Array.from(container.querySelectorAll('button'))
      .find((button) => button.textContent?.startsWith('Older'))!
      .click()
  );
  expect(container.querySelector('[data-testid="sent-message"]')?.textContent).toContain(
    'Coins: 1'
  );
  expect(container.querySelector('[data-testid="sent-message"]')?.textContent).toContain(
    new Date(item.expiresAt).toLocaleString()
  );
});
