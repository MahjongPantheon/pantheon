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

import { notationToId } from './notationToId';

describe('Notation converter', () => {
  it('Should convert notations to id list', () => {
    expect(notationToId('12345m123s321p22z')).toEqual([
      0, 4, 8, 12, 16, 72, 76, 80, 44, 40, 36, 112, 113,
    ]);
    expect(notationToId('123456789m')).toEqual([0, 4, 8, 12, 16, 20, 24, 28, 32]);
    expect(notationToId('123456789p')).toEqual([36, 40, 44, 48, 52, 56, 60, 64, 68]);
    expect(notationToId('123456789s')).toEqual([72, 76, 80, 84, 88, 92, 96, 100, 104]);
    expect(notationToId('1234567z')).toEqual([108, 112, 116, 120, 124, 128, 132]);
    expect(notationToId('1111p1111s1111m')).toEqual([36, 37, 38, 39, 72, 73, 74, 75, 0, 1, 2, 3]);
  });
});
