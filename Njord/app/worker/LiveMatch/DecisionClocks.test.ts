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

import { vi } from 'vitest';
import { DecisionClocks, resultAnimationsMs } from './DecisionClocks';

afterEach(() => vi.useRealTimers());

it.each([1, 2, 3, 4])(
  'allows five seconds per result page for %s pages and the payment animation',
  (pages) => {
    vi.useFakeTimers();
    vi.setSystemTime(1000);
    const clocks = new DecisionClocks();
    clocks.reset([1]);
    clocks.start(1, 42, true, 0, pages);
    const allowance = pages * 5000 + 1300;
    expect(clocks.snapshot().clocks[1].turnMs).toBe(allowance);
    expect(clocks.deadline(1)).toBe(1000 + 2 * allowance);
    expect(clocks.present(1, 42, 5000)).toBe(true);
    expect(clocks.deadline(1)).toBe(Math.min(5000 + allowance, 1000 + 2 * allowance));
    expect(clocks.present(1, 42, 6000)).toBe(false);
  }
);

it('includes each winner’s yaku animation before the per-page confirmation windows', () => {
  const status: Ron = {
    type: 'ron',
    roundIndex: 0,
    honbaCount: 0,
    riichi: [],
    loserId: 4,
    wins: [
      { winnerId: 1, han: 3, fu: 30, yaku: { 31: 2, 50: 1 }, points: [] },
      { winnerId: 2, han: 3, fu: 30, yaku: { 32: 1, 33: 1, 36: 1 }, points: [] },
    ],
  };
  expect(resultAnimationsMs(status)).toBe(2100);
  const clocks = new DecisionClocks();
  clocks.start(1, 1, true, 0, 3, resultAnimationsMs(status));
  expect(clocks.snapshot().clocks[1].turnMs).toBe(18400);
});
