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

// @vitest-environment node

import { describe, expect, it } from 'vitest';
import { isGoalPointsValid } from './validation';

describe('goal points validation', () => {
  it.each([0, 29999, '', NaN])('rejects an invalid goal score of %s', (goalPoints) => {
    expect(isGoalPointsValid(goalPoints, { startPoints: 30000, playAdditionalRounds: true })).toBe(
      false
    );
  });

  it.each([30000, 35000])('accepts a goal score of %s', (goalPoints) => {
    expect(isGoalPointsValid(goalPoints, { startPoints: 30000, playAdditionalRounds: true })).toBe(
      true
    );
  });

  it('checks the current initial points', () => {
    expect(isGoalPointsValid(30000, { startPoints: 35000, playAdditionalRounds: true })).toBe(
      false
    );
  });

  it('allows an unused goal score when additional rounds are disabled', () => {
    expect(isGoalPointsValid(0, { startPoints: 30000, playAdditionalRounds: false })).toBe(true);
  });
});
