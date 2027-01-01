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
import { EmbeddedLogin } from './EmbeddedLogin';
import { MantineProvider } from '@mantine/core';
import { auth, authCtx } from '../hooks/auth';
import { ProfileLogin } from './ProfileLogin';

const { api, storage, navigate } = vi.hoisted(() => ({
  api: {
    setEventId: vi.fn(),
    setCredentials: vi.fn(),
    authorize: vi.fn(),
    authorizeCodePhrase: vi.fn(),
    registerCodeAccount: vi.fn(),
  },
  storage: { setPersonId: vi.fn(), setAuthToken: vi.fn() },
  navigate: vi.fn(),
}));
vi.mock('../hooks/api', () => ({ useApi: () => api }));
vi.mock('../hooks/storage', () => ({ useStorage: () => storage }));
vi.mock('../hooks/i18n', () => ({ useI18n: () => ({ _t: (message: string) => message }) }));
vi.mock('../hooks/pageTitle', () => ({ usePageTitle: vi.fn() }));
vi.mock('wouter', () => ({
  useLocation: () => ['/profile/login/embedded', navigate],
  Link: ({ to, children }: { to: string; children: React.ReactNode }) => (
    <a href={to}>{children}</a>
  ),
  Redirect: ({ to }: { to: string }) => <span data-testid='redirect'>{to}</span>,
}));

let root: Root;
let container: HTMLDivElement;
beforeEach(async () => {
  vi.clearAllMocks();
  api.authorize.mockResolvedValue({ personId: 123, authToken: 'shared-cookie-token' });
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  await act(async () => root.render(<EmbeddedLogin />));
  await tab('email');
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  window.history.replaceState(null, '', '/');
});

async function fill(name: string, value: string) {
  const input = container.querySelector<HTMLInputElement>(`[data-testid="forseti-login-${name}"]`)!;
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

test('renders only the normal credential form, without navigation or other account links', () => {
  expect(container.querySelectorAll('input')).toHaveLength(2);
  expect(container.querySelector('label')).toBeNull();
  expect(container.querySelector('#auth-email')!.getAttribute('placeholder')).toBe('Email');
  expect(container.querySelector('#auth-password')!.getAttribute('placeholder')).toBe('Password');
  expect(container.querySelector('nav, header, footer, a')).toBeNull();
  expect(container.querySelector('[data-testid="forseti-login-submit"]')).not.toBeNull();
});
test('starts with five entry choices and opens a form only after Continue', async () => {
  await act(async () =>
    container.querySelector<HTMLButtonElement>('[data-testid="forseti-login-back"]')!.click()
  );
  const choices = container.querySelectorAll<HTMLInputElement>('input[type="radio"]');
  expect([...choices].map((choice) => choice.value)).toEqual([
    'email',
    'signup',
    'code',
    'register',
    'guest',
  ]);
  expect(choices[0].checked).toBe(true);
  expect(container.querySelector('#auth-email')).toBeNull();
  expect(container.querySelector('[role="tablist"], .embeddedAuth-guest')).toBeNull();
  await submit();
  expect(container.querySelector('#auth-email')).not.toBeNull();
});
test('opens ordinary Pantheon registration without signing in or leaving the chooser', async () => {
  const open = vi.spyOn(window, 'open').mockReturnValue(null);
  await tab('signup');
  expect(open).toHaveBeenCalledWith('/profile/signup', '_blank', 'noopener,noreferrer');
  expect(api.registerCodeAccount).not.toHaveBeenCalled();
  expect(storage.setAuthToken).not.toHaveBeenCalled();
  expect(container.querySelector('[data-testid="forseti-login-continue"]')).not.toBeNull();
});
test('uses the existing authentication API and cookie storage without navigating into Forseti', async () => {
  await fill('email', 'player@example.org');
  await fill('password', 'password');
  await act(async () =>
    container
      .querySelector('form')!
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
  );
  expect(api.authorize).toHaveBeenCalledWith('player@example.org', 'password');
  expect(storage.setPersonId).toHaveBeenCalledWith(123);
  expect(storage.setAuthToken).toHaveBeenCalledWith('shared-cookie-token');
  expect(navigate).not.toHaveBeenCalled();
});
test('keeps the form open after invalid credentials', async () => {
  api.authorize.mockRejectedValue(new Error('Invalid credentials'));
  await fill('email', 'player@example.org');
  await fill('password', 'wrong');
  await act(async () =>
    container
      .querySelector('form')!
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
  );
  expect(container.textContent).toContain('Failed to authorize');
  expect(storage.setAuthToken).not.toHaveBeenCalled();
});

test('requires a valid email and a nonempty password before authentication', async () => {
  await act(async () =>
    container
      .querySelector('form')!
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
  );
  expect(api.authorize).not.toHaveBeenCalled();
  expect(container.textContent).toContain('Invalid email');
  await fill('email', 'valid@example.org');
  await submit();
  expect(container.textContent).toContain('Please enter password');
});

test('notifies only the actual embedding window, without passing credentials', async () => {
  const postMessage = vi.fn();
  const nonce = 'a'.repeat(32);
  vi.stubGlobal('parent', { postMessage });
  vi.spyOn(document, 'referrer', 'get').mockReturnValue('https://play.example.org/');
  window.history.replaceState(null, '', '?parentOrigin=https://play.example.org&nonce=' + nonce);
  await act(async () => root.render(<EmbeddedLogin />));
  expect(postMessage).toHaveBeenCalledWith(
    { type: 'pantheon.login.ready', height: 1, nonce },
    'https://play.example.org'
  );
  postMessage.mockClear();
  await fill('email', 'player@example.org');
  await fill('password', 'password');
  await act(async () =>
    container
      .querySelector('form')!
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
  );
  expect(postMessage).toHaveBeenCalledWith(
    { type: 'pantheon.login.complete', nonce },
    'https://play.example.org'
  );
});

test('the normal login page retains its recovery link and navigation after sign-in', async () => {
  await act(async () =>
    root.render(
      <MantineProvider>
        <ProfileLogin />
      </MantineProvider>
    )
  );
  expect(container.querySelector('a')?.getAttribute('href')).toBe('/profile/resetPassword');
  await fill('email', 'PLAYER@example.org');
  await fill('password', 'password');
  await act(async () =>
    container
      .querySelector('form')!
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
  );
  expect(api.authorize).toHaveBeenCalledWith('player@example.org', 'password');
  expect(navigate).toHaveBeenCalledWith('/');
});

test('the normal login page redirects an already authenticated user', async () => {
  await act(async () =>
    root.render(
      <MantineProvider>
        <authCtx.Provider value={{ ...auth, isLoggedIn: true }}>
          <ProfileLogin />
        </authCtx.Provider>
      </MantineProvider>
    )
  );
  expect(container.querySelector('[data-testid="redirect"]')?.textContent).toBe('/profile/manage');
});

async function submit() {
  await act(async () =>
    container
      .querySelector('form')!
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
  );
}
async function tab(id: string) {
  const back = container.querySelector<HTMLButtonElement>('[data-testid="forseti-login-back"]');
  if (back) await act(async () => back.click());
  await act(async () =>
    container
      .querySelector<HTMLInputElement>('input[name="login-choice"][value="' + id + '"]')!
      .click()
  );
  await submit();
}
async function username(value: string) {
  const input = container.querySelector<HTMLInputElement>('#auth-username')!;
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}
test('Back returns to the choices and preserves drafts in each form', async () => {
  await fill('email', 'draft@example.org');
  await fill('password', 'secret');
  await tab('code');
  await fill('code', 'my phrase');
  await tab('email');
  expect(container.querySelector<HTMLInputElement>('#auth-email')!.value).toBe('draft@example.org');
  expect(container.querySelector<HTMLInputElement>('#auth-password')!.value).toBe('secret');
  await tab('register');
  await username('DraftPlayer');
  await tab('code');
  expect(
    container.querySelector<HTMLInputElement>('[data-testid="forseti-login-code"]')!.value
  ).toBe('my phrase');
  expect(container.querySelector('[data-testid="forseti-login-code"]')!.getAttribute('type')).toBe(
    'text'
  );
  await tab('register');
  expect(container.querySelector<HTMLInputElement>('#auth-username')!.value).toBe('DraftPlayer');
});
test('validates and authorizes code phrases through Frey', async () => {
  await tab('code');
  await submit();
  expect(container.textContent).toContain('Please enter your code phrase.');
  api.authorizeCodePhrase.mockRejectedValueOnce(new Error('Invalid code'));
  await fill('code', ' wrong ');
  await submit();
  expect(container.textContent).toContain('Check your code phrase');
  api.authorizeCodePhrase.mockResolvedValue({ personId: 45, authToken: 'code-token' });
  await fill('code', ' good ');
  await submit();
  expect(api.authorizeCodePhrase).toHaveBeenLastCalledWith('good');
  expect(storage.setPersonId).toHaveBeenCalledWith(45);
});
test('registration validates usernames and handles duplicate and network failures', async () => {
  await tab('register');
  await submit();
  expect(api.registerCodeAccount).not.toHaveBeenCalled();
  await username('more than twelve');
  await submit();
  expect(api.registerCodeAccount).not.toHaveBeenCalled();
  api.registerCodeAccount
    .mockRejectedValueOnce({ code: 'already_exists' })
    .mockRejectedValueOnce(new Error('offline'));
  await username(' Alice ');
  await submit();
  expect(api.registerCodeAccount).toHaveBeenCalledWith('Alice');
  expect(container.textContent).toContain('already taken');
  await submit();
  expect(container.textContent).toContain('Unable to register');
});
test('holds newly issued credentials in memory until the phrase has been saved', async () => {
  const passphrase = 'CID123-abcde-123456789abcd';
  api.registerCodeAccount.mockResolvedValue({ personId: 123, authToken: 'new-token', passphrase });
  await tab('register');
  await username('Player');
  await submit();
  expect(container.querySelector<HTMLInputElement>('[aria-label="Your code phrase"]')!.value).toBe(
    passphrase
  );
  expect(storage.setAuthToken).not.toHaveBeenCalled();
  expect(
    container.querySelector<HTMLButtonElement>('[data-testid="forseti-login-back"]')!.disabled
  ).toBe(true);
  const copy = [...container.querySelectorAll('button')].find(
    (button) => button.textContent === 'Copy code phrase'
  )!;
  const writeText = vi.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
  await act(async () => copy.click());
  expect(writeText).toHaveBeenCalledWith(passphrase);
  writeText.mockRejectedValue(new Error('denied'));
  await act(async () => copy.click());
  expect(container.textContent).toContain('Select and copy your code phrase.');
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: undefined });
  Object.defineProperty(document, 'execCommand', {
    configurable: true,
    value: vi.fn().mockReturnValue(true),
  });
  await act(async () => copy.click());
  expect(document.execCommand).toHaveBeenCalledWith('copy');
  const saved = [...container.querySelectorAll('button')].find(
    (button) => button.textContent === 'I saved my code phrase. Continue'
  )!;
  await act(async () => saved.click());
  expect(storage.setPersonId).toHaveBeenCalledWith(123);
  expect(storage.setAuthToken).toHaveBeenCalledWith('new-token');
});
test('guest notifications and parent errors are bound to the embedding origin and nonce', async () => {
  const postMessage = vi.fn();
  const nonce = 'b'.repeat(32);
  const parent = { postMessage };
  vi.stubGlobal('parent', parent);
  vi.spyOn(document, 'referrer', 'get').mockReturnValue('https://play.example.org/');
  window.history.replaceState(null, '', '?parentOrigin=https://play.example.org&nonce=' + nonce);
  await act(async () => root.render(<EmbeddedLogin />));
  await tab('guest');
  const guest = container.querySelector<HTMLButtonElement>(
    '[data-testid="forseti-login-continue"]'
  )!;
  expect(postMessage).toHaveBeenCalledWith(
    { type: 'pantheon.login.guest', nonce },
    'https://play.example.org'
  );
  const error = (origin: string, token: string) =>
    window.dispatchEvent(
      new MessageEvent('message', {
        source: parent as unknown as Window,
        origin,
        data: { type: 'pantheon.login.error', nonce: token, message: 'Retry login' },
      })
    );
  await act(async () => {
    error('https://wrong.example.org', nonce);
    error('https://play.example.org', 'wrong');
  });
  expect(guest.matches(':disabled')).toBe(true);
  await act(async () => error('https://play.example.org', nonce));
  expect(guest.matches(':disabled')).toBe(false);
  expect(container.querySelector('[role="alert"]')!.textContent).toBe('Retry login');
});
