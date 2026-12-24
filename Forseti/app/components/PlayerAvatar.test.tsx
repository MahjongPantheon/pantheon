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
import { createRoot } from 'react-dom/client';
import { MantineProvider } from '@mantine/core';
import { PlayerAvatar, makeColor, makeInitials } from './PlayerAvatar';
import { env } from '../env';

it.each([
  ['', ''],
  ['[Deleted account #123]', ''],
  ['alice', 'A'],
  ['  alice   bob charlie  ', 'AB'],
])('uses initials appropriate for %s', (title, initials) => {
  expect(makeInitials(title)).toBe(initials);
});

it('uses a neutral color without a name and a stable color for a named player', () => {
  expect(makeColor('')).toBe('gray');
  expect(makeColor('Alice')).toBe(makeColor('Alice'));
  expect(makeColor('Alice')).not.toBe('gray');
});

it('renders an uploaded avatar with a cache version and supports explicit sizing', async () => {
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  try {
    await act(async () =>
      root.render(
        <MantineProvider env='test'>
          <PlayerAvatar
            p={{ id: 7, title: 'Alice Bob', hasAvatar: true, lastUpdate: '123' }}
            size='lg'
            radius='sm'
          />
        </MantineProvider>
      )
    );
    expect(container.querySelector('img')?.getAttribute('src')).toBe(
      `${env.urls.gullveig}/files/avatars/user_7.jpg?123`
    );
    expect(container.querySelector('[title="#7"]')).not.toBeNull();
  } finally {
    act(() => root.unmount());
    container.remove();
  }
});
