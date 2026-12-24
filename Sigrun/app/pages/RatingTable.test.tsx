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

import * as React from 'react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MantineProvider } from '@mantine/core';
import { RatingTable } from './RatingTable';
import { RatingOrderBy } from '../helpers/ratingPlaces';

const fixture = vi.hoisted(() => ({
  players: [105000, 100000, 100000, 95000].map((rating, index) => ({
    id: index + 1,
    title: `Player ${index + 1}`,
    rating,
    gamesPlayed: index === 0 ? 5 : 4,
    avgPlace: 1.5 + index * 0.25,
    avgScore: 25000,
    chips: 0,
    penaltiesCount: 0,
  })),
}));

vi.mock('../hooks/useIsomorphicState', () => ({
  useIsomorphicState: () => [fixture.players, null, false],
}));
vi.mock('../hooks/useEvent', () => ({
  useEvent: () => [{ id: 1, title: 'Test event', isTeam: false, withChips: false }],
}));
vi.mock('../hooks/api', () => ({ useApi: () => ({}) }));
vi.mock('../hooks/i18n', () => ({ useI18n: () => ({ _t: (text: string) => text }) }));
vi.mock('../hooks/storage', () => ({ useStorage: () => ({ getDimmed: () => false }) }));
vi.mock('../components/Meta', () => ({ Meta: () => null }));
vi.mock('../components/PlayerAvatar', () => ({ PlayerAvatar: () => null }));
vi.mock('../components/EventTypeIcon', () => ({ EventTypeIcon: () => null }));
vi.mock('../components/TeamTable', () => ({ TeamTable: () => null }));

beforeEach(() => {
  fixture.players.sort((a, b) => a.id - b.id);
  vi.stubGlobal('matchMedia', () => ({
    matches: true,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('rating table places and CSV export', () => {
  it('keeps player row identity when the rating order changes', () => {
    const tree = (
      <MantineProvider>
        <RatingTable params={{ eventId: '1' }} />
      </MantineProvider>
    );
    const view = render(tree);
    const first = screen.getByTestId('sigrun-rating-player-row-1');
    fixture.players.reverse();
    view.rerender(
      <MantineProvider>
        <RatingTable params={{ eventId: '1' }} />
      </MantineProvider>
    );
    expect(screen.getByTestId('sigrun-rating-player-row-1')).toBe(first);
    expect(screen.getAllByTestId(/sigrun-rating-player-row-/)[0].dataset.testid).toBe(
      'sigrun-rating-player-row-4'
    );
  });
  it('includes shared place labels in server-rendered markup', () => {
    const markup = renderToString(
      <MantineProvider>
        <RatingTable params={{ eventId: '1' }} />
      </MantineProvider>
    );
    const page = new DOMParser().parseFromString(markup, 'text/html');

    expect(
      fixture.players.map(
        (player) =>
          page.querySelector(`[data-testid="sigrun-rating-player-place-${player.id}"]`)?.textContent
      )
    ).toEqual(['1', '2-3', '2-3', '4']);
  });

  it.each<[RatingOrderBy | undefined, string[]]>([
    [undefined, ['1', '2-3', '2-3', '4']],
    ['games_and_rating', ['1', '2-3', '2-3', '4']],
    ['avg_place', ['1', '2', '3', '4']],
  ])('uses the same places in the %s view and downloaded CSV', async (orderBy, expected) => {
    const createObjectURL = vi.fn((_blob: Blob) => 'blob:test-rating');
    const revokeObjectURL = vi.fn();
    vi.stubGlobal('URL', Object.assign(class extends URL {}, { createObjectURL, revokeObjectURL }));
    render(
      <MantineProvider>
        <RatingTable params={{ eventId: '1', orderBy }} />
      </MantineProvider>
    );

    expect(
      fixture.players.map(
        (player) => screen.getByTestId(`sigrun-rating-player-place-${player.id}`).textContent
      )
    ).toEqual(expected);
    expect(
      screen.getAllByTestId(/sigrun-rating-player-link-/).map((link) => link.textContent)
    ).toEqual(fixture.players.map((player) => player.title));

    fireEvent.click(screen.getByTestId('sigrun-rating-download-csv'));
    const csv = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.readAsText(createObjectURL.mock.calls[0][0]);
    });
    const rows = csv
      .split('\n')
      .slice(1)
      .map((line) => line.split(','));
    expect(rows.map((row) => row[0])).toEqual(expected);
    expect(rows.map((row) => row[2])).toEqual(fixture.players.map((player) => player.title));
    await waitFor(() =>
      expect(revokeObjectURL).toHaveBeenCalledExactlyOnceWith('blob:test-rating')
    );
  });
});
