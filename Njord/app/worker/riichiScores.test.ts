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

import { riichiScores } from './riichiScores';

it('removes placed deposits once without changing the engine balances', () => {
  const scores = { 1: 25000, 2: 1000, 3: -100, 4: 25000 };
  expect(riichiScores(scores, [1, 2, 2])).toEqual({ 1: 24000, 2: 0, 3: -100, 4: 25000 });
  expect(scores[1]).toBe(25000);
  expect(riichiScores(scores, [])).toEqual(scores);
});
