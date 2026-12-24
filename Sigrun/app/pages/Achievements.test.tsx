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

import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MantineProvider } from '@mantine/core';
import { Achievements } from './Achievements';

vi.mock('../hooks/api', () => ({ useApi: () => ({}) }));
vi.mock('../hooks/useEvent', () => ({ useEvent: () => [{ id: 42, title: 'Example event' }] }));
vi.mock('../hooks/i18n', () => ({
  useI18n: () => ({
    _t: (message: string) => message,
    _pt: (_context: string, message: string) => message,
  }),
}));
vi.mock('../hooks/useIsomorphicState', () => ({
  useIsomorphicState: () => [
    {
      players: [{ id: 1, title: 'Winner' }],
      achievements: [
        { achievementId: 'bestHand', achievementData: JSON.stringify({ playerIds: [1], han: 13 }) },
      ],
      lastUpdate: '2026-10-27 12:00:00',
    },
  ],
}));
vi.mock('../components/Meta', () => ({ Meta: () => null }));
vi.mock('../components/EventTypeIcon', () => ({ EventTypeIcon: () => null }));

beforeEach(() => {
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it('expands achievement lists without placing block content inside a paragraph', async () => {
  const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
  render(
    <MantineProvider>
      <Achievements params={{ eventId: '42' }} />
    </MantineProvider>
  );
  fireEvent.click(screen.getByTestId('sigrun-achievement-toggle-bestHand'));
  const winner = await screen.findByText('Winner');
  expect(winner.closest('ul')).not.toBeNull();
  expect(winner.closest('p')).toBeNull();
  expect(errors).not.toHaveBeenCalled();
});
