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

import { expect } from '@playwright/test';

export type DrawEvent = {
  kind: 'wall' | 'announcement-start' | 'announcement-end' | 'draw';
  count?: number;
  meldTiles: number;
  tileId?: number;
  announcing: boolean;
};

export function assertDrawSequence(events: DrawEvent[], count: number, kan = false) {
  const wall = events.findIndex((event) => event.kind === 'wall' && event.count === count);
  const draw = events.findIndex((event) => event.kind === 'draw');
  expect(wall, JSON.stringify(events)).toBeGreaterThanOrEqual(0);
  expect(draw, JSON.stringify(events)).toBeGreaterThan(wall);
  expect(events[draw].count).toBe(count);
  expect(events.filter((event) => event.kind === 'draw')).toHaveLength(1);
  if (kan) {
    const start = events.findIndex((event) => event.kind === 'announcement-start');
    const end = events.findIndex((event) => event.kind === 'announcement-end');
    expect(start, JSON.stringify(events)).toBeGreaterThanOrEqual(0);
    expect(end).toBeGreaterThan(start);
    expect(wall).toBeGreaterThan(end);
    expect(events[draw].announcing).toBe(false);
    expect(events[draw].meldTiles).toBe(4);
  }
}
