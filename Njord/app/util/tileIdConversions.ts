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

import { Tile, Meld as MeldRRS } from 'riichi-rs-node';
import { doraTypeSequenceRRS, tileTypes } from './tiles';

export const toClosedPart = (tiles: number[]) =>
  tiles.map((tile) => {
    if (tile < 0 || tile > 135) {
      throw new Error('unknown tile');
    }
    return tileTypes[tile as keyof typeof tileTypes];
  });

export const toOpenPart = (melds?: Meld[]) => {
  if (!melds) {
    return [];
  }
  return melds.map((meld) => {
    return {
      open: meld.type !== 'ankan',
      tiles: meld.tileIds.map((id) => tileTypes[id as keyof typeof tileTypes]),
    };
  });
};

export const toClosedPartRRS = (tiles: number[]) =>
  tiles.map((tile) => {
    if (tile < 0 || tile > 135) {
      throw new Error('unknown tile');
    }
    return (tileTypes[tile as keyof typeof tileTypes] + 1) as Tile;
  });

export const toOpenPartRRS = (melds?: Meld[]) => {
  if (!melds) {
    return [];
  }
  return melds.map((meld) => {
    return [
      /*open: */ meld.type !== 'ankan',
      // The scorer only recognizes ascending sequences as melds; otherwise it
      // merges their tiles into the concealed hand and awards closed-hand yaku.
      /*tiles: */ meld.tileIds
        .map((id) => (tileTypes[id as keyof typeof tileTypes] + 1) as Tile)
        .sort((a, b) => a - b),
    ] as MeldRRS;
  });
};

export const toDora = (deadWall: number[], kanCount: number, openUradora?: boolean) => {
  const dora: number[] = [];
  const uradora: number[] = [];
  const startIndex = 4 - kanCount;
  for (let i = 0; i <= kanCount; i++) {
    dora.push(tileTypes[deadWall[startIndex + i * 2] as keyof typeof tileTypes]);
    if (openUradora) {
      uradora.push(tileTypes[deadWall[startIndex + i * 2 + 1] as keyof typeof tileTypes]);
    }
  }
  return { dora, uradora };
};

export const toDoraRRS = (deadWall: number[], kanCount: number, openUradora?: boolean) => {
  const dora: Tile[] = [];
  const uradora: Tile[] = [];
  const startIndex = 4 - kanCount;
  for (let i = 0; i <= kanCount; i++) {
    dora.push((tileTypes[deadWall[startIndex + i * 2] as keyof typeof tileTypes] + 1) as Tile);
    if (openUradora) {
      uradora.push(
        (tileTypes[deadWall[startIndex + i * 2 + 1] as keyof typeof tileTypes] + 1) as Tile
      );
    }
  }
  return { dora, uradora };
};

export const toDoraTypesRRS = (indicators: Tile[]) =>
  indicators.map((indicator) => doraTypeSequenceRRS[indicator]) as Tile[];
