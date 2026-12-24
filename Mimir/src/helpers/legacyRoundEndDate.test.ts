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

import { legacyRoundEndDate } from './legacyRoundEndDate.js';

describe('legacy round end dates', () => {
  it('converts pg Date objects to strings without changing the instant', () => {
    const date = new Date('2021-10-26T14:20:18.123+03:00');
    expect(legacyRoundEndDate(date)).toBe('2021-10-26T11:20:18.123Z');
  });

  it('preserves timestamps already returned as strings', () => {
    const date = '2021-10-26 11:20:18.123456';
    expect(legacyRoundEndDate(date)).toBe(date);
  });

  it.each([null, undefined])('leaves an absent timestamp unset (%s)', (date) => {
    expect(legacyRoundEndDate(date)).toBeUndefined();
  });
});
