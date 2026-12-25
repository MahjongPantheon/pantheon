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
import { ProfileManage } from './ProfileManage';

const { api, show } = vi.hoisted(() => ({
  api: {
    setEventId: vi.fn(),
    getCountries: vi.fn(),
    getPersonalInfo: vi.fn(),
    updatePersonalInfo: vi.fn(),
  },
  show: vi.fn(),
}));
const i18n = { _t: (text: string) => text };
const storage = { getPersonId: () => 7 };
vi.mock('../hooks/api', () => ({ useApi: () => api }));
vi.mock('../hooks/i18n', () => ({ useI18n: () => i18n }));
vi.mock('../hooks/storage', () => ({ useStorage: () => storage }));
vi.mock('../hooks/pageTitle', () => ({ usePageTitle: vi.fn() }));
vi.mock('@mantine/notifications', () => ({ notifications: { show } }));
vi.mock('@mantine/nprogress', () => ({
  nprogress: { reset: vi.fn(), start: vi.fn(), complete: vi.fn() },
}));

let container: HTMLDivElement;
let root: Root;

beforeEach(async () => {
  vi.stubEnv('VITE_ENABLE_PANTHEON_ADDON', 'true');
  vi.resetAllMocks();
  api.updatePersonalInfo.mockResolvedValue(true);
  api.getCountries.mockResolvedValue({ countries: [], preferredByIp: 'DE' });
  api.getPersonalInfo.mockResolvedValue({
    email: 'a@b.test',
    title: 'Alice',
    nickname: 'AliceOnline',
    city: '',
    phone: '',
    tenhouId: '',
    roninId: 'alice',
    country: 'DE',
    hasAvatar: false,
  });
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  await act(async () => {
    root.render(
      <MantineProvider env='test'>
        <ProfileManage />
      </MantineProvider>
    );
  });
});

afterEach(() => {
  vi.unstubAllEnvs();
  act(() => root.unmount());
  container.remove();
});

async function save() {
  await act(async () => {
    container
      .querySelector('form')!
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  });
}

async function setNickname(value: string) {
  const input = container.querySelector<HTMLInputElement>(
    '[data-testid="forseti-profile-manage-nickname"]'
  )!;
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

it('loads the nickname separately and saves a trimmed Unicode nickname', async () => {
  const input = container.querySelector<HTMLInputElement>(
    '[data-testid="forseti-profile-manage-nickname"]'
  )!;
  expect(input.value).toBe('AliceOnline');
  await setNickname('  ' + '😀'.repeat(12) + '  ');
  api.updatePersonalInfo.mockResolvedValue(true);
  await save();
  expect(api.updatePersonalInfo.mock.calls[0][13]).toBe('😀'.repeat(12));
  expect(api.updatePersonalInfo.mock.calls[0][1]).toBe('Alice');
});

it('shows a taken nickname on its field', async () => {
  api.updatePersonalInfo.mockRejectedValue({
    code: 'already_exists',
    msg: 'Nickname is already taken',
  });
  await save();
  const field = container.querySelector('[data-testid="forseti-profile-manage-nickname"]')!;
  expect(field.closest('.mantine-InputWrapper-root')?.textContent).toContain(
    'This nickname is already taken'
  );
  expect(show).not.toHaveBeenCalled();
});

it.each(['a', 'я', '界', '😀'])('rejects more than twelve %s characters', async (character) => {
  await setNickname(character.repeat(13));
  await save();
  expect(api.updatePersonalInfo).not.toHaveBeenCalled();
  expect(container.textContent).toContain('Nickname cannot be longer than 12 characters');
});

it('lets the user clear their nickname', async () => {
  await setNickname('   ');
  await save();
  expect(api.updatePersonalInfo.mock.calls[0][13]).toBe('');
});

it('shows a taken Ronin nickname as an error on its field', async () => {
  api.updatePersonalInfo.mockRejectedValue({
    code: 'already_exists',
    msg: 'Ronin ID is already taken',
  });

  await save();

  expect(api.updatePersonalInfo.mock.calls[0][12]).toBe('alice');
  const field = container.querySelector('[data-testid="forseti-profile-manage-ronin-id"]')!;
  expect(field.closest('.mantine-InputWrapper-root')?.textContent).toContain(
    'This Ronin nickname is already taken'
  );
  expect(show).not.toHaveBeenCalled();
});

it('reports any other failed save', async () => {
  api.updatePersonalInfo.mockRejectedValue(new Error('offline'));

  await save();

  expect(show).toHaveBeenCalledWith(expect.objectContaining({ color: 'red' }));
});

it('saves the trimmed Ronin nickname and reports a refused save', async () => {
  api.updatePersonalInfo.mockResolvedValueOnce(true).mockResolvedValueOnce(false);
  const input = container.querySelector<HTMLInputElement>(
    '[data-testid="forseti-profile-manage-ronin-id"]'
  )!;
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(
      input,
      '  bob  '
    );
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });

  await save();
  expect(api.updatePersonalInfo.mock.calls[0][12]).toBe('bob');
  expect(show).not.toHaveBeenCalled();

  await save();
  expect(show).toHaveBeenCalledWith(expect.objectContaining({ color: 'red' }));
});

it('hides the nickname and leaves it out of profile updates when disabled', async () => {
  act(() => {
    vi.stubEnv('VITE_ENABLE_PANTHEON_ADDON', 'false');
    window.dispatchEvent(new Event('pantheon:environment'));
  });
  expect(container.querySelector('[data-testid="forseti-profile-manage-nickname"]')).toBeNull();
  await save();
  expect(api.updatePersonalInfo).toHaveBeenCalledTimes(1);
  expect(api.updatePersonalInfo.mock.calls[0][13]).toBeUndefined();
});

it('separates general information and nicknames while preserving edits across tabs', async () => {
  const tabs = [...container.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
  expect(tabs.map((tab) => tab.textContent)).toEqual(['General information', 'Nicknames']);
  expect(tabs[0].getAttribute('aria-selected')).toBe('true');
  const input = container.querySelector<HTMLInputElement>(
    '[data-testid="forseti-profile-manage-nickname"]'
  )!;
  expect(input.closest('[role="tabpanel"]')?.id).toContain('nicknames');
  expect(input.closest('.mantine-InputWrapper-root')?.textContent).toContain(
    'Little Sparrow nickname'
  );
  await act(async () => tabs[1].click());
  await setNickname('NewName');
  await act(async () => tabs[0].click());
  await save();
  expect(api.updatePersonalInfo.mock.calls[0][13]).toBe('NewName');
});
