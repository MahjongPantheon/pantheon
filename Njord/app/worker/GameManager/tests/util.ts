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

import { notationToId } from '../../../util/notationToId';

export function stabilizeWalls(wall: number[], deadWall: number[]) {
  wall[0] = notationToId('9p')[0];
  wall[1] = notationToId('9p')[0] + 1;
  wall[2] = notationToId('9p')[0] + 2;
  wall[3] = notationToId('9p')[0] + 3;
  wall[4] = notationToId('9s')[0];
  deadWall[4] = notationToId('8p')[0];
  deadWall[6] = notationToId('8p')[0] + 1;
  deadWall[8] = notationToId('8p')[0] + 2;
}
