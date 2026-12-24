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

export const tileTypes = {
  0: 0,
  1: 0,
  2: 0,
  3: 0,

  4: 1,
  5: 1,
  6: 1,
  7: 1,

  8: 2,
  9: 2,
  10: 2,
  11: 2,

  12: 3,
  13: 3,
  14: 3,
  15: 3,

  16: 4,
  17: 4,
  18: 4,
  19: 4,

  20: 5,
  21: 5,
  22: 5,
  23: 5,

  24: 6,
  25: 6,
  26: 6,
  27: 6,

  28: 7,
  29: 7,
  30: 7,
  31: 7,

  32: 8,
  33: 8,
  34: 8,
  35: 8,

  36: 9,
  37: 9,
  38: 9,
  39: 9,

  40: 10,
  41: 10,
  42: 10,
  43: 10,

  44: 11,
  45: 11,
  46: 11,
  47: 11,

  48: 12,
  49: 12,
  50: 12,
  51: 12,

  52: 13,
  53: 13,
  54: 13,
  55: 13,

  56: 14,
  57: 14,
  58: 14,
  59: 14,

  60: 15,
  61: 15,
  62: 15,
  63: 15,

  64: 16,
  65: 16,
  66: 16,
  67: 16,

  68: 17,
  69: 17,
  70: 17,
  71: 17,

  72: 18,
  73: 18,
  74: 18,
  75: 18,

  76: 19,
  77: 19,
  78: 19,
  79: 19,

  80: 20,
  81: 20,
  82: 20,
  83: 20,

  84: 21,
  85: 21,
  86: 21,
  87: 21,

  88: 22,
  89: 22,
  90: 22,
  91: 22,

  92: 23,
  93: 23,
  94: 23,
  95: 23,

  96: 24,
  97: 24,
  98: 24,
  99: 24,

  100: 25,
  101: 25,
  102: 25,
  103: 25,

  104: 26,
  105: 26,
  106: 26,
  107: 26,

  108: 27,
  109: 27,
  110: 27,
  111: 27,

  112: 28,
  113: 28,
  114: 28,
  115: 28,

  116: 29,
  117: 29,
  118: 29,
  119: 29,

  120: 30,
  121: 30,
  122: 30,
  123: 30,

  124: 31,
  125: 31,
  126: 31,
  127: 31,

  128: 32,
  129: 32,
  130: 32,
  131: 32,

  132: 33,
  133: 33,
  134: 33,
  135: 33,
};

export const isAka = (tile: number) => tile === 19 || tile === 55 || tile === 91;
export const countAka = (closed: number[], open?: Meld[]) => {
  const allTiles = [...closed];
  (open ?? []).forEach((meld) => {
    allTiles.push(...meld.tileIds);
  });
  return allTiles.reduce((acc, tile) => (isAka(tile) ? acc + 1 : acc), 0);
};

export const doraTypeSequence = {
  // manzu
  0: 1,
  1: 2,
  2: 3,
  3: 4,
  4: 5,
  5: 6,
  6: 7,
  7: 8,
  8: 0,

  // pinzu
  9: 10,
  10: 11,
  11: 12,
  12: 13,
  13: 14,
  14: 15,
  15: 16,
  16: 17,
  17: 9,

  // souzu
  18: 19,
  19: 20,
  20: 21,
  21: 22,
  22: 23,
  23: 24,
  24: 25,
  25: 26,
  26: 18,

  // winds
  27: 28,
  28: 29,
  29: 30,
  30: 27,

  // dragons
  31: 32,
  32: 33,
  33: 31,
};

export const doraTypeSequenceRRS = {
  [Tile.M1]: Tile.M2,
  [Tile.M2]: Tile.M3,
  [Tile.M3]: Tile.M4,
  [Tile.M4]: Tile.M5,
  [Tile.M5]: Tile.M6,
  [Tile.M6]: Tile.M7,
  [Tile.M7]: Tile.M8,
  [Tile.M8]: Tile.M9,
  [Tile.M9]: Tile.M1,
  [Tile.P1]: Tile.P2,
  [Tile.P2]: Tile.P3,
  [Tile.P3]: Tile.P4,
  [Tile.P4]: Tile.P5,
  [Tile.P5]: Tile.P6,
  [Tile.P6]: Tile.P7,
  [Tile.P7]: Tile.P8,
  [Tile.P8]: Tile.P9,
  [Tile.P9]: Tile.P1,
  [Tile.S1]: Tile.S2,
  [Tile.S2]: Tile.S3,
  [Tile.S3]: Tile.S4,
  [Tile.S4]: Tile.S5,
  [Tile.S5]: Tile.S6,
  [Tile.S6]: Tile.S7,
  [Tile.S7]: Tile.S8,
  [Tile.S8]: Tile.S9,
  [Tile.S9]: Tile.S1,
  [Tile.East]: Tile.South,
  [Tile.South]: Tile.West,
  [Tile.West]: Tile.North,
  [Tile.North]: Tile.East,
  [Tile.Haku]: Tile.Hatsu,
  [Tile.Hatsu]: Tile.Chun,
  [Tile.Chun]: Tile.Haku,
};
