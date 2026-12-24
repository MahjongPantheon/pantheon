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

import { lazy, Suspense } from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

vi.mock('react-chartjs-2', () => ({ Bar: () => <canvas data-testid='bar-canvas' /> }));
afterEach(cleanup);

it('renders when a stats graph imports the chart wrapper through React.lazy', async () => {
  const BarGraph = lazy(() => import('./BarGraph'));
  render(
    <Suspense fallback={null}>
      <BarGraph data={{ datasets: [{ data: [{ x: '1', y: 5 }] }] }} />
    </Suspense>
  );
  expect(await screen.findByTestId('bar-canvas')).toBeTruthy();
});
