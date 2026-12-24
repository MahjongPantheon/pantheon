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

const typeMap = {
  '1m': 0,
  '2m': 1,
  '3m': 2,
  '4m': 3,
  '5m': 4,
  '6m': 5,
  '7m': 6,
  '8m': 7,
  '9m': 8,
  '1p': 9,
  '2p': 10,
  '3p': 11,
  '4p': 12,
  '5p': 13,
  '6p': 14,
  '7p': 15,
  '8p': 16,
  '9p': 17,
  '1s': 18,
  '2s': 19,
  '3s': 20,
  '4s': 21,
  '5s': 22,
  '6s': 23,
  '7s': 24,
  '8s': 25,
  '9s': 26,
  '1z': 27,
  '2z': 28,
  '3z': 29,
  '4z': 30,
  '5z': 31,
  '6z': 32,
  '7z': 33,
};

// Mostly for testing, don't use it in prod code
export const notationToId = (notation: string) => {
  const tiles = [];
  let acc = [];
  for (const character of notation) {
    if (character === 'm' || character === 'p' || character === 's' || character === 'z') {
      for (const digit of acc) {
        tiles.push(typeMap[(digit + character) as keyof typeof typeMap]);
      }
      acc = [];
    } else {
      acc.push(character);
    }
  }

  const mapToId: Record<number, number> = {};
  for (let i = 0; i < 34; i++) {
    mapToId[i] = i * 4;
  }

  for (let i = 0; i < tiles.length; i++) {
    tiles[i] = mapToId[tiles[i]]++;
  }

  return tiles;
};
