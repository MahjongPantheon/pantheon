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

import { packScript, unpackScript } from '../../helpers/eventPrescript.js';

describe('EventPrescript', () => {
  it('should pack event script', () => {
    const script = [
      [
        [1, 2, 3, 4],
        [5, 6, 7, 8],
      ],
      [
        [1, 3, 5, 7],
        [2, 4, 6, 8],
      ],
    ];
    const expected = ['1-2-3-4', '5-6-7-8', '', '1-3-5-7', '2-4-6-8'].join('\n');
    expect(packScript(script)).toEqual(expected);
  });

  it('should unpack event script', () => {
    const expected = [
      [
        [1, 2, 3, 4],
        [5, 6, 7, 8],
      ],
      [
        [1, 3, 5, 7],
        [2, 4, 6, 8],
      ],
    ];
    const script = ['1-2-3-4', '5-6-7-8', '', '1-3-5-7', '2-4-6-8'].join('\n');
    expect(unpackScript(script)).toEqual(expected);
  });
});
