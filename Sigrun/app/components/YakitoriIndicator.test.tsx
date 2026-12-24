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

import { cleanup, render, screen } from '@testing-library/react';
import { MantineProvider } from '@mantine/core';
import { afterEach, expect, it, vi } from 'vitest';
import { YakitoriIndicator } from './YakitoriIndicator';

vi.mock('../hooks/i18n', () => ({
  useI18n: () => ({ _t: (text: string) => `Translated ${text}` }),
}));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it('gives the yakitori status image a translated accessible name', () => {
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  render(
    <MantineProvider>
      <YakitoriIndicator />
    </MantineProvider>
  );
  expect(screen.getByRole('img', { name: 'Translated Yakitori' })).toBeTruthy();
});
