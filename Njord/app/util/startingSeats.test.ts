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

import { startingSeats } from './startingSeats';

it('reaches all 24 starting wind assignments without changing the participant list', () => {
  const players = [1, -1, -2, -3];
  const arrangements = new Set<string>();
  for (let first = 0; first < 4; first++)
    for (let second = 0; second < 3; second++)
      for (let third = 0; third < 2; third++) {
        const choices = [first, second, third];
        const bounds: number[] = [];
        const seats = startingSeats(players, (max) => {
          bounds.push(max);
          return choices.shift()!;
        });
        expect(bounds).toEqual([4, 3, 2]);
        expect([...seats].sort((a, b) => a - b)).toEqual([-3, -2, -1, 1]);
        arrangements.add(JSON.stringify(seats));
      }
  expect(arrangements.size).toBe(24);
  expect(players).toEqual([1, -1, -2, -3]);
});
