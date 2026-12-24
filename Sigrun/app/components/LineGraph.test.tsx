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

import { Suspense } from 'react';
import { renderToString } from 'react-dom/server';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { Chart } from 'chart.js';
import LineGraph from './LineGraph';

const { loadZoom } = vi.hoisted(() => ({ loadZoom: vi.fn() }));
vi.mock('chartjs-plugin-zoom', () => {
  loadZoom();
  return { default: { id: 'zoom' } };
});
vi.mock('react-chartjs-2', () => ({ Line: () => <canvas data-testid='line-canvas' /> }));
afterEach(cleanup);

it('keeps the browser-only zoom dependency out of server rendering', () => {
  expect(renderToString(<LineGraph data={{ datasets: [] }} />)).toBe('');
  expect(loadZoom).not.toHaveBeenCalled();
});

it('registers zoom before creating the client chart', async () => {
  render(
    <Suspense fallback={null}>
      <LineGraph data={{ datasets: [] }} />
    </Suspense>
  );
  await screen.findByTestId('line-canvas');
  expect(loadZoom).toHaveBeenCalledOnce();
  expect(Chart.registry.getPlugin('zoom')?.id).toBe('zoom');
});

it('still renders the chart if the optional zoom chunk fails to load', async () => {
  vi.resetModules();
  vi.doMock('chartjs-plugin-zoom', () => {
    throw new Error('Zoom chunk unavailable');
  });
  try {
    const { default: FallbackGraph } = await import('./LineGraph');
    render(
      <Suspense fallback={null}>
        <FallbackGraph data={{ datasets: [] }} />
      </Suspense>
    );
    await screen.findByTestId('line-canvas');
  } finally {
    vi.doUnmock('chartjs-plugin-zoom');
  }
});
