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
import { EmbeddedNickname } from './EmbeddedNickname';
import { isEmbeddedNicknameMessage } from '../../../Common/embeddedNickname';

const { api, i18n } = vi.hoisted(() => ({
  api: { getLoginIdentity: vi.fn(), getPersonalInfo: vi.fn(), updateOnlineNickname: vi.fn() },
  i18n: { _t: (message: string) => message, selectLocale: vi.fn() },
}));
vi.mock('../hooks/api', () => ({ useApi: () => api }));
vi.mock('../hooks/i18n', () => ({ useI18n: () => i18n }));

let root: Root;
let container: HTMLDivElement;
const nonce = 'b'.repeat(32);
let postMessage: ReturnType<typeof vi.fn>;
beforeEach(async () => {
  vi.clearAllMocks();
  api.getLoginIdentity.mockResolvedValue({
    personId: 7,
    email: 'player@example.org',
    codeAccount: false,
  });
  api.getPersonalInfo.mockResolvedValue({ id: 7, title: 'Offline name', nickname: 'OnlineName' });
  api.updateOnlineNickname.mockResolvedValue({ success: true });
  postMessage = vi.fn();
  vi.stubGlobal('parent', { postMessage });
  vi.spyOn(document, 'referrer', 'get').mockReturnValue('https://game.example.org/');
  window.history.replaceState(null, '', '?parentOrigin=https://game.example.org&nonce=' + nonce);
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  await act(async () => root.render(<EmbeddedNickname />));
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
  window.history.replaceState(null, '', '/');
});
async function fill(value: string) {
  await act(async () => {
    const input = container.querySelector('input')!;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}
async function submit() {
  await act(async () =>
    container
      .querySelector('form')!
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
  );
}

it('shows only one prefilled nickname field and its save button', () => {
  expect(container.querySelectorAll('input')).toHaveLength(1);
  expect(container.querySelector('input')!.value).toBe('OnlineName');
  expect(container.querySelector('label')!.textContent).toBe('How do we call you?');
  expect(container.querySelectorAll('button')).toHaveLength(1);
  expect(container.querySelector('button')!.textContent).toBe('Save');
  expect(container.querySelector('nav,header,footer,a')).toBeNull();
  expect(api.getPersonalInfo).toHaveBeenCalledWith(7);
});

it('updates only the online name and notifies the verified embedding origin on success', async () => {
  await fill('  Cafe\u0301桃  ');
  await submit();
  expect(api.updateOnlineNickname).toHaveBeenCalledWith('Café桃');
  expect(postMessage).toHaveBeenCalledWith(
    { type: 'pantheon.nickname.complete', nonce },
    'https://game.example.org'
  );
  expect(
    postMessage.mock.calls.every(
      ([message]) =>
        !('authToken' in message) && !('personId' in message) && !('nickname' in message)
    )
  ).toBe(true);
});

it('shows duplicate-name errors without closing and lets the user retry', async () => {
  api.updateOnlineNickname.mockRejectedValueOnce({
    code: 'already_exists',
    msg: 'Nickname is already taken',
  });
  await fill('Taken');
  await submit();
  expect(container.querySelector('[role="alert"]')!.textContent).toBe(
    'This nickname is already taken'
  );
  expect(
    postMessage.mock.calls.some(([message]) => message.type === 'pantheon.nickname.complete')
  ).toBe(false);
  await fill('Available');
  await submit();
  expect(api.updateOnlineNickname).toHaveBeenLastCalledWith('Available');
  expect(postMessage).toHaveBeenCalledWith(
    { type: 'pantheon.nickname.complete', nonce },
    'https://game.example.org'
  );
});

it('expires request errors after five seconds', async () => {
  vi.useFakeTimers();
  api.updateOnlineNickname.mockRejectedValueOnce(new Error('Network failed'));
  await submit();
  expect(container.querySelector('[role="alert"]')!.textContent).toContain(
    'Unable to update nickname'
  );
  await act(async () => vi.advanceTimersByTime(4999));
  expect(container.querySelector('[role="alert"]')).not.toBeNull();
  await act(async () => vi.advanceTimersByTime(1));
  expect(container.querySelector('[role="alert"]')).toBeNull();
});

it('does not close when the service declines the update', async () => {
  api.updateOnlineNickname.mockResolvedValueOnce({ success: false });
  await submit();
  expect(container.querySelector('[role="alert"]')!.textContent).toContain(
    'Unable to update nickname'
  );
  expect(
    postMessage.mock.calls.some(([message]) => message.type === 'pantheon.nickname.complete')
  ).toBe(false);
});

it('validates Unicode length and allows clearing the online name', async () => {
  await fill('桃'.repeat(13));
  await submit();
  expect(api.updateOnlineNickname).not.toHaveBeenCalled();
  expect(container.textContent).toContain('Nickname cannot be longer than 12 characters');
  await fill('桃'.repeat(12));
  await submit();
  expect(api.updateOnlineNickname).toHaveBeenCalledWith('桃'.repeat(12));
  await fill('');
  await submit();
  expect(api.updateOnlineNickname).toHaveBeenLastCalledWith('');
});

it('blocks repeat submits while the save is pending', async () => {
  let resolve!: (value: { success: boolean }) => void;
  api.updateOnlineNickname.mockReturnValueOnce(
    new Promise((done) => {
      resolve = done;
    })
  );
  await submit();
  await submit();
  expect(api.updateOnlineNickname).toHaveBeenCalledOnce();
  expect(container.querySelector('fieldset')!.disabled).toBe(true);
  await act(async () => resolve({ success: true }));
});

it('requires a confirmed email account before loading or enabling the field', async () => {
  act(() => root.unmount());
  api.getPersonalInfo.mockClear();
  api.getLoginIdentity.mockResolvedValueOnce({ personId: 7, email: '', codeAccount: true });
  root = createRoot(container);
  await act(async () => root.render(<EmbeddedNickname />));
  expect(api.getPersonalInfo).not.toHaveBeenCalled();
  expect(container.querySelector('fieldset')!.disabled).toBe(true);
  expect(container.textContent).toContain('A confirmed email account is required.');
});

it('validates nonce-bound nickname messages separately from login messages', () => {
  expect(isEmbeddedNicknameMessage({ type: 'pantheon.nickname.complete', nonce }, nonce)).toBe(
    true
  );
  expect(
    isEmbeddedNicknameMessage({ type: 'pantheon.nickname.ready', height: 200, nonce }, nonce)
  ).toBe(true);
  expect(
    isEmbeddedNicknameMessage({ type: 'pantheon.nickname.language', language: 'jp', nonce }, nonce)
  ).toBe(true);
  for (const message of [
    null,
    { type: 'pantheon.nickname.complete', nonce: 'wrong' },
    { type: 'pantheon.login.complete', nonce },
    { type: 'pantheon.nickname.ready', height: Infinity, nonce },
    { type: 'pantheon.nickname.language', language: 'unknown', nonce },
  ])
    expect(isEmbeddedNicknameMessage(message, nonce)).toBe(false);
});

it('keeps the development preview local without reading or editing a real account', async () => {
  act(() => root.unmount());
  vi.clearAllMocks();
  window.history.replaceState(null, '', '?preview=1');
  root = createRoot(container);
  await act(async () => root.render(<EmbeddedNickname />));
  expect(container.querySelector('input')!.value).toBe('Preview player');
  expect(container.querySelector('fieldset')!.disabled).toBe(true);
  expect(api.getLoginIdentity).not.toHaveBeenCalled();
  await submit();
  expect(api.updateOnlineNickname).not.toHaveBeenCalled();
});

it('ignores the preview query in compiled forms and requires a confirmed account', async () => {
  act(() => root.unmount());
  vi.clearAllMocks();
  vi.stubEnv('DEV', false);
  api.getLoginIdentity.mockResolvedValueOnce({ personId: 7, email: '', codeAccount: true });
  window.history.replaceState(null, '', '?preview=1');
  root = createRoot(container);
  try {
    await act(async () => root.render(<EmbeddedNickname />));
    expect(api.getLoginIdentity).toHaveBeenCalled();
    expect(api.getPersonalInfo).not.toHaveBeenCalled();
    expect(container.querySelector('input')!.value).toBe('');
    expect(container.querySelector('fieldset')!.disabled).toBe(true);
    expect(container.textContent).toContain('A confirmed email account is required.');
    expect(api.updateOnlineNickname).not.toHaveBeenCalled();
  } finally {
    vi.unstubAllEnvs();
  }
});
