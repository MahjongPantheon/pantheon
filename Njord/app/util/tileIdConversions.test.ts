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

import { Tile } from 'riichi-rs-node';
import { toClosedPart, toDora, toOpenPart, toOpenPartRRS } from './tileIdConversions';

describe('Tile ID conversions to riichi-ts format', () => {
  it('should convert closed part of hand', () => {
    const closedPart = [5, 12, 14, 21, 22, 23, 41, 81, 85, 86, 87, 88];
    const expectedTypes = [1, 3, 3, 5, 5, 5, 10, 20, 21, 21, 21, 22];
    expect(toClosedPart(closedPart)).toEqual(expectedTypes);
  });

  it('should convert melds to open part format', () => {
    const melds: Meld[] = [
      { type: 'chi', takenId: 1, takenFrom: 2, tileIds: [1, 5, 9] },
      { type: 'pon', takenId: 2, takenFrom: 2, tileIds: [2, 3, 1] },
      { type: 'ankan', tileIds: [84, 85, 86, 87] },
      { type: 'daiminkan', takenId: 41, takenFrom: 3, tileIds: [40, 41, 42, 43] },
      {
        type: 'shominkan',
        takenId: 22,
        takenFrom: 3,
        upgradeTileId: 23,
        tileIds: [20, 21, 22, 23],
      },
    ];
    const expected = [
      { open: true, tiles: [0, 1, 2] },
      { open: true, tiles: [0, 0, 0] },
      { open: false, tiles: [21, 21, 21, 21] },
      { open: true, tiles: [10, 10, 10, 10] },
      { open: true, tiles: [5, 5, 5, 5] },
    ];
    expect(toOpenPart(melds)).toEqual(expected);
  });

  it('should convert dead wall to dora list', () => {
    expect(toDora([10, 24, 122, 95, 84, 32, 54, 98, 11, 45, 23, 43, 41, 94], 0)).toEqual({
      dora: [21],
      uradora: [],
    });
    expect(toDora([24, 122, 95, 84, 32, 54, 98, 11, 45, 23, 43, 41, 94, 10], 1)).toEqual({
      dora: [21, 13],
      uradora: [],
    });
    expect(toDora([122, 95, 84, 32, 54, 98, 11, 45, 23, 43, 41, 94, 10, 24], 2)).toEqual({
      dora: [21, 13, 2],
      uradora: [],
    });
    expect(toDora([95, 84, 32, 54, 98, 11, 45, 23, 43, 41, 94, 10, 24, 122], 3)).toEqual({
      dora: [21, 13, 2, 5],
      uradora: [],
    });

    expect(toDora([10, 24, 122, 95, 84, 32, 54, 98, 11, 45, 23, 43, 41, 94], 0, true)).toEqual({
      dora: [21],
      uradora: [8],
    });
    expect(toDora([24, 122, 95, 84, 32, 54, 98, 11, 45, 23, 43, 41, 94, 10], 1, true)).toEqual({
      dora: [21, 13],
      uradora: [8, 24],
    });
    expect(toDora([122, 95, 84, 32, 54, 98, 11, 45, 23, 43, 41, 94, 10, 24], 2, true)).toEqual({
      dora: [21, 13, 2],
      uradora: [8, 24, 11],
    });
    expect(toDora([95, 84, 32, 54, 98, 11, 45, 23, 43, 41, 94, 10, 24, 122], 3, true)).toEqual({
      dora: [21, 13, 2, 5],
      uradora: [8, 24, 11, 10],
    });
  });
});

describe('Scorer meld conversion', () => {
  it.each([
    [26, 29, 32],
    [26, 32, 29],
    [29, 26, 32],
    [29, 32, 26],
    [32, 26, 29],
    [32, 29, 26],
  ])(
    'normalizes a called sequence ordered %i, %i, %i without changing its physical tiles',
    (...tileIds) => {
      const melds: Meld[] = [{ type: 'chi', tileIds, takenId: 26, takenFrom: 4 }];
      const before = structuredClone(melds);
      expect(toOpenPartRRS(melds)).toEqual([[true, [Tile.M7, Tile.M8, Tile.M9]]]);
      expect(melds).toEqual(before);
    }
  );

  it('keeps an ankan concealed and other kans and triplets open', () => {
    const melds: Meld[] = [
      { type: 'ankan', tileIds: [84, 87, 85, 86] },
      { type: 'daiminkan', tileIds: [40, 43, 41, 42], takenId: 40, takenFrom: 2 },
      {
        type: 'shominkan',
        tileIds: [20, 23, 21, 22],
        takenId: 20,
        takenFrom: 2,
        upgradeTileId: 23,
      },
      { type: 'pon', tileIds: [108, 110, 109], takenId: 108, takenFrom: 2 },
    ];
    expect(toOpenPartRRS(melds)).toEqual([
      [false, [Tile.S4, Tile.S4, Tile.S4, Tile.S4]],
      [true, [Tile.P2, Tile.P2, Tile.P2, Tile.P2]],
      [true, [Tile.M6, Tile.M6, Tile.M6, Tile.M6]],
      [true, [Tile.East, Tile.East, Tile.East]],
    ]);
  });
});
