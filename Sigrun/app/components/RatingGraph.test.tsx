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
import type { Chart, ChartEvent, ActiveElement, ScriptableContext } from 'chart.js';
import type { ChartProps } from 'react-chartjs-2';
import { MantineProvider } from '@mantine/core';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PlayersGetPlayerStatsResponse } from 'tsclients/proto/mimir.pb';
import { RatingGraph } from './RatingGraph';

let chartProps: Omit<ChartProps<'line'>, 'type'>;
let icons: HTMLImageElement[];
vi.mock('./LineGraph', () => ({
  default: (props: typeof chartProps) => {
    chartProps = props;
    return <div data-testid='rating-chart' />;
  },
}));
beforeEach(() => {
  icons = [];
  vi.stubGlobal('Image', function (width: number, height: number) {
    const icon = document.createElement('img');
    icon.width = width;
    icon.height = height;
    icons.push(icon);
    return icon;
  });
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const history = (hash: string, delta: number) => ({
  tables: [1, 2, 3, 4].map((playerId) => ({
    playerId,
    sessionHash: hash,
    eventId: 1,
    score: 0,
    ratingDelta: playerId === 1 ? -3 * delta : delta,
    place: playerId,
    title: String(playerId),
    hasAvatar: false,
    lastUpdate: '',
  })),
});
const stats: PlayersGetPlayerStatsResponse = {
  ...PlayersGetPlayerStatsResponse.decode(new Uint8Array()),
  ratingHistory: [1500, 1530, 1520, 1510],
  scoreHistory: [history('first', -10), history('second', 5), history('third', 5)],
};

async function setup(
  overrides: Partial<React.ComponentProps<typeof RatingGraph>> = {},
  colorScheme: 'light' | 'dark' = 'light'
) {
  const props = {
    playerId: 1,
    playerStats: stats,
    lastSelectionX: null,
    lastSelectionHash: null,
    setLastSelectionX: vi.fn(),
    setLastSelectionHash: vi.fn(),
    onSelectGame: vi.fn(),
    ...overrides,
  };
  const tree = (next = props) => (
    <MantineProvider forceColorScheme={colorScheme}>
      <React.Suspense fallback={null}>
        <RatingGraph {...next} />
      </React.Suspense>
    </MantineProvider>
  );
  const view = render(tree());
  await screen.findByTestId('rating-chart');
  return { props, ...view, tree };
}

function select(index?: number) {
  chartProps.options?.onClick?.(
    { type: 'click' } as ChartEvent,
    index === undefined ? [] : [{ index, datasetIndex: 0 } as ActiveElement],
    {} as Chart<'line'>
  );
}

describe('rating history selection', () => {
  it('zooms with the range slider while keeping original game indices and restores the full range', async () => {
    const { props } = await setup();
    const data = chartProps.data;
    act(() => screen.getByRole('slider', { name: 'First displayed game' }).focus());
    fireEvent.keyDown(screen.getByRole('slider', { name: 'First displayed game' }), {
      key: 'ArrowRight',
    });
    act(() => screen.getByRole('slider', { name: 'Last displayed game' }).focus());
    fireEvent.keyDown(screen.getByRole('slider', { name: 'Last displayed game' }), {
      key: 'ArrowLeft',
    });
    expect(chartProps.options?.scales?.x).toMatchObject({ min: 1, max: 2 });
    expect(chartProps.data).toBe(data);
    select(2);
    expect(props.onSelectGame).toHaveBeenLastCalledWith(stats.scoreHistory[1]);
    act(() => screen.getByRole('slider', { name: 'First displayed game' }).focus());
    fireEvent.keyDown(screen.getByRole('slider', { name: 'First displayed game' }), {
      key: 'ArrowLeft',
    });
    act(() => screen.getByRole('slider', { name: 'Last displayed game' }).focus());
    fireEvent.keyDown(screen.getByRole('slider', { name: 'Last displayed game' }), {
      key: 'ArrowRight',
    });
    expect(chartProps.options?.scales?.x).toMatchObject({ min: 0, max: 3 });
  });

  it('resets the visible range when the player or rating history changes', async () => {
    const { props, tree, rerender } = await setup();
    const narrow = () => {
      act(() => screen.getByRole('slider', { name: 'First displayed game' }).focus());
      fireEvent.keyDown(screen.getByRole('slider', { name: 'First displayed game' }), {
        key: 'ArrowRight',
      });
      expect(chartProps.options?.scales?.x).toMatchObject({ min: 1, max: 3 });
    };
    narrow();
    rerender(tree({ ...props, playerId: 2 }));
    expect(chartProps.options?.scales?.x).toMatchObject({ min: 0, max: 3 });
    narrow();
    rerender(
      tree({ ...props, playerId: 2, playerStats: { ...stats, ratingHistory: [1500, 1530] } })
    );
    expect(chartProps.options?.scales?.x).toMatchObject({ min: 0, max: 1 });
    expect(screen.queryByRole('slider')).toBeNull();
  });

  it('allows native touch scrolling across the chart', async () => {
    await setup();
    // Expose native touch-action support, which jsdom does not implement, before Hammer loads.
    const descriptor = Object.getOwnPropertyDescriptor(
      CSSStyleDeclaration.prototype,
      'touchAction'
    );
    Object.defineProperty(CSSStyleDeclaration.prototype, 'touchAction', {
      value: 'auto',
      writable: true,
      configurable: true,
    });
    const { default: zoomPlugin } = await import('chartjs-plugin-zoom');
    const canvas = document.createElement('canvas');
    document.body.append(canvas);
    const chart = { canvas } as Chart<'line'>;
    const options = {
      pan: { enabled: false },
      zoom: chartProps.options?.plugins?.zoom?.zoom,
    };
    try {
      zoomPlugin.start?.(chart, {}, options);
      expect(canvas.style.touchAction).toBe('auto');
    } finally {
      zoomPlugin.stop?.(chart, {}, options);
      canvas.remove();
      if (descriptor)
        Object.defineProperty(CSSStyleDeclaration.prototype, 'touchAction', descriptor);
      else Reflect.deleteProperty(CSSStyleDeclaration.prototype, 'touchAction');
    }
  });

  it('handles unavailable statistics in dark mode without selecting an invalid game', async () => {
    const { props } = await setup({ playerStats: undefined, lastSelectionHash: 'missing' }, 'dark');
    expect(chartProps.data.datasets[0].data).toEqual([]);
    expect(props.setLastSelectionX).toHaveBeenLastCalledWith(null);
    select(1);
    expect(props.onSelectGame).not.toHaveBeenCalled();
  });
  it('selects every tapped game immediately without capturing scroll gestures', async () => {
    const { props } = await setup();
    expect(chartProps.options?.interaction).toEqual({ mode: 'nearest', intersect: false });
    expect(chartProps.options?.plugins?.zoom?.zoom?.pinch?.enabled).toBe(false);
    expect(chartProps.options?.plugins?.zoom?.zoom?.wheel?.enabled).toBe(false);
    for (const index of [1, 3, 2]) {
      select(index);
      expect(props.onSelectGame).toHaveBeenLastCalledWith(stats.scoreHistory[index - 1]);
      expect(props.setLastSelectionX).toHaveBeenLastCalledWith(index);
      expect(props.setLastSelectionHash).toHaveBeenLastCalledWith(
        stats.scoreHistory[index - 1].tables[0].sessionHash
      );
    }
    select(0);
    select();
    select(99);
    expect(props.onSelectGame).toHaveBeenCalledTimes(3);
  });

  it('restores valid selections and clears a missing game when the player changes', async () => {
    const { props, rerender, tree } = await setup({ lastSelectionHash: 'second' });
    expect(props.setLastSelectionX).toHaveBeenLastCalledWith(2);
    rerender(tree({ ...props, playerId: 2, playerStats: { ...stats, scoreHistory: [] } }));
    expect(props.setLastSelectionX).toHaveBeenLastCalledWith(null);
  });

  it('renders winning stars and enlarges selections made by the preview controls', async () => {
    const { props, rerender, tree } = await setup({ lastSelectionX: 1 });
    const point = (property: 'pointStyle' | 'radius', index: number) => {
      const value = chartProps.options?.elements?.point?.[property];
      if (typeof value !== 'function') throw new Error('Missing point callback');
      return value({ dataIndex: index } as ScriptableContext<'line'>, {});
    };
    expect(point('pointStyle', 1)).toBe('circle');
    fireEvent.load(icons[0]);
    fireEvent.load(icons[1]);
    expect(point('pointStyle', 0)).toBe('circle');
    expect(point('pointStyle', 1)).toBe(icons[1]);
    expect(point('radius', 1)).toBe(8);
    const data = chartProps.data;
    rerender(tree({ ...props, lastSelectionX: 2 }));
    expect(chartProps.data).toBe(data);
    expect(point('pointStyle', 1)).toBe(icons[0]);
    expect(point('pointStyle', 2)).toBe('circle');
    expect(point('radius', 1)).toBe(3);
    expect(point('radius', 2)).toBe(8);
  });
});
