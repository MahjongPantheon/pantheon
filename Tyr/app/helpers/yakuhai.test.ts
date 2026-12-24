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

import { YakuId as Y } from './yaku';
import { getWindYaku, getYakuhaiToAdd, yakuhai, windYaku } from './yakuhai';
import { addYakuToList, makeYakuGraph, pack, unpack } from './yakuCompatibility';
import { getHan } from './yakuValues';

it('resolves seat and round winds independently for every seat and round', () => {
  for (let round = 1; round <= 16; round++) {
    for (let player = 0; player < 4; player++) {
      for (let wind = 0; wind < 4; wind++) {
        const expected = [
          ...((player - (round - 1) + 16) % 4 === wind ? [windYaku[wind][0]] : []),
          ...(Math.floor((round - 1) / 4) === wind ? [windYaku[wind][1]] : []),
        ];
        expect(getWindYaku(windYaku[wind][0], round, player)).toEqual(expected);
        expect(getWindYaku(windYaku[wind][1], round, player)).toEqual(expected);
      }
    }
  }
});

it('resolves three-player winds through East, South and West without a North seat', () => {
  for (let round = 1; round <= 9; round++) {
    for (let player = 0; player < 3; player++) {
      for (let wind = 0; wind < 4; wind++) {
        const expected = [
          ...((player - (round - 1) + 9) % 3 === wind ? [windYaku[wind][0]] : []),
          ...(Math.floor((round - 1) / 3) === wind ? [windYaku[wind][1]] : []),
        ];
        expect(getWindYaku(windYaku[wind][0], round, player, 3)).toEqual(expected);
        expect(getWindYaku(windYaku[wind][1], round, player, 3)).toEqual(expected);
      }
    }
  }
});

it('counts every individual yakuhai as one han in open and closed hands', () => {
  for (const yaku of yakuhai) {
    expect(getHan([yaku])).toBe(1);
    expect(getHan([Y.__OPENHAND, yaku])).toBe(1);
  }
  expect(getHan([Y.EAST_SEAT_WIND, Y.EAST_ROUND_WIND])).toBe(2);
});

it('combines individual yakuhai and suppresses them with yakuman', () => {
  const graph = makeYakuGraph();
  expect(addYakuToList(graph, Y.RED_DRAGON, [Y.EAST_ROUND_WIND, Y.TOITOI])).toEqual(
    expect.arrayContaining([Y.RED_DRAGON, Y.EAST_ROUND_WIND, Y.TOITOI])
  );
  expect(addYakuToList(graph, Y.SHOSANGEN, [Y.RED_DRAGON, Y.GREEN_DRAGON])).toEqual(
    expect.arrayContaining([Y.SHOSANGEN, Y.RED_DRAGON, Y.GREEN_DRAGON])
  );
  expect(() => addYakuToList(graph, Y.PINFU, [Y.RED_DRAGON])).toThrow();
  expect(addYakuToList(graph, Y.DAISANGEN, [Y.RED_DRAGON, Y.TOITOI])).toEqual([Y.DAISANGEN]);
});

it('preserves positional packing for legacy hands and round trips new yaku', () => {
  const old = pack([Y.YAKUHAI2]).slice(0, -yakuhai.length);
  expect(unpack(old)).toEqual([Y.YAKUHAI2]);
  expect(unpack(pack(yakuhai))).toEqual(yakuhai);
});

it('checks the whole wind group before adding and allows exactly four yakuhai', () => {
  const winds = [Y.EAST_SEAT_WIND, Y.EAST_ROUND_WIND];
  expect(getYakuhaiToAdd([Y.RED_DRAGON, Y.GREEN_DRAGON], winds)).toEqual(winds);
  expect(
    getYakuhaiToAdd([Y.RED_DRAGON, Y.GREEN_DRAGON, Y.SOUTH_ROUND_WIND], winds)
  ).toBeUndefined();
});

it.each([Y.RED_DRAGON, Y.GREEN_DRAGON, Y.WHITE_DRAGON])(
  'rejects any third dragon (%s)',
  (third: Y) => {
    const selected = [Y.RED_DRAGON, Y.GREEN_DRAGON, Y.WHITE_DRAGON].filter((id) => id !== third);
    expect(getYakuhaiToAdd(selected, [third])).toBeUndefined();
  }
);
