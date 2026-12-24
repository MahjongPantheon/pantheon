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

import { fromTenhou, Yaku } from './yaku.js';

describe('Yaku', () => {
  it('should convert properly from tenhou ids', () => {
    const yakuList = '1,1,2,1,24,2,52,2,53,1,54,3';
    const yakumanList = '45';
    expect(fromTenhou(yakuList, yakumanList)).toEqual({
      yaku: [Yaku.RIICHI, Yaku.IPPATSU, Yaku.ITTSU, Yaku.CHUURENPOUTO],
      yakuman: 1,
      dora: 6,
      han: -1,
    });
  });
});

describe('individual imported yakuhai', () => {
  const awards = [
    Yaku.EAST_SEAT_WIND,
    Yaku.SOUTH_SEAT_WIND,
    Yaku.WEST_SEAT_WIND,
    Yaku.NORTH_SEAT_WIND,
    Yaku.EAST_ROUND_WIND,
    Yaku.SOUTH_ROUND_WIND,
    Yaku.WEST_ROUND_WIND,
    Yaku.NORTH_ROUND_WIND,
    Yaku.WHITE_DRAGON,
    Yaku.GREEN_DRAGON,
    Yaku.RED_DRAGON,
  ];

  it.each(awards.map((yaku, index) => [index + 10, yaku]))(
    'preserves imported ID %s as %s',
    (id, yaku) => {
      expect(fromTenhou(`${id},1`, '')).toEqual({ yaku: [yaku], han: 1, dora: 0, yakuman: 0 });
    }
  );

  it('preserves double winds and three dragon awards without legacy aggregation', () => {
    expect(fromTenhou('10,1,14,1,18,1,19,1,20,1,52,2', '')).toEqual({
      yaku: [
        Yaku.EAST_SEAT_WIND,
        Yaku.EAST_ROUND_WIND,
        Yaku.WHITE_DRAGON,
        Yaku.GREEN_DRAGON,
        Yaku.RED_DRAGON,
      ],
      han: 7,
      dora: 2,
      yakuman: 0,
    });
  });
});

describe('aggregate imported yakuhai', () => {
  it.each([1, 2, 3, 4])('aggregates %s yakuhai without changing han or dora', (count) => {
    const yaku = ['10,1', '14,1', '18,1', '19,1'].slice(0, count).join(',');
    expect(fromTenhou(`1,1,${yaku},52,2`, '', true)).toEqual({
      yaku: [Yaku.RIICHI, [Yaku.YAKUHAI1, Yaku.YAKUHAI2, Yaku.YAKUHAI3, Yaku.YAKUHAI4][count - 1]],
      han: count + 3,
      dora: 2,
      yakuman: 0,
    });
  });

  it('preserves yakuman in aggregate mode', () => {
    expect(fromTenhou('', '39', true)).toEqual({
      yaku: [Yaku.DAISANGEN],
      han: -1,
      dora: 0,
      yakuman: 1,
    });
  });
});
