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

const redIds = [19, 55, 91];

export function tenhouTile(id: number, redDora = true) {
  if (!Number.isInteger(id) || id < 0 || id > 135) throw new Error('Invalid replay tile');
  if (redDora && redIds.includes(id)) return 51 + redIds.indexOf(id);
  const type = Math.floor(id / 4);
  return type < 27 ? (Math.floor(type / 9) + 1) * 10 + (type % 9) + 1 : 41 + type - 27;
}

export function tileType(value: number) {
  if (value >= 51 && value <= 53) return (value - 51) * 9 + 4;
  const suit = Math.floor(value / 10);
  const number = value % 10;
  if (suit >= 1 && suit <= 3 && number >= 1 && number <= 9) return (suit - 1) * 9 + number - 1;
  if (suit === 4 && number >= 1 && number <= 7) return 27 + number - 1;
  throw new Error('Invalid tenhou6 tile');
}

/** Allocate physical copies once; called and discarded tiles retain their identity. */
export class TileAllocator {
  private readonly used = new Set<number>();
  constructor(private readonly red: boolean) {}
  take(value: number) {
    const type = tileType(value);
    const id =
      value >= 51
        ? redIds[value - 51]
        : [0, 1, 2, 3]
            .map((copy) => type * 4 + copy)
            .find(
              (candidate) => !this.used.has(candidate) && (!this.red || !redIds.includes(candidate))
            );
    if (id === undefined || this.used.has(id)) throw new Error('Too many copies of a replay tile');
    this.used.add(id);
    return id;
  }
}
