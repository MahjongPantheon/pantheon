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

import { parseTenhou6 } from '../../../Common/replay/parse';

/** Supply a deterministic complete wall for browser checks using an ordinary tenhou6 fixture. */
export function replayWithWall(file: Record<string, unknown>) {
  const game = parseTenhou6(file);
  for (const round of game.rounds) {
    const draws = round.events.filter((event) => event.type === 'draw');
    const used = new Set([...round.hands.flat(), ...draws.map((draw) => draw.tile)]);
    const unused = Array.from({ length: 136 }, (_, id) => id).filter((id) => !used.has(id));
    const dead: Array<number | undefined> = Array.from({ length: 14 });
    draws.filter((draw) => draw.replacement).forEach((draw, index) => (dead[index] = draw.tile));
    (round.result.deadWall?.dora ?? round.indicators).forEach(
      (id, index) => (dead[4 + index * 2] = id)
    );
    round.result.deadWall?.ura?.forEach((id, index) => (dead[5 + index * 2] = id));
    for (let index = 0; index < dead.length; index++)
      dead[index] ??= unused.find((id) => !dead.includes(id));
    if (dead.some((id) => id === undefined)) throw new Error('Incomplete fixture dead wall');
    round.deadWall = dead as number[];
    round.wall = [
      ...round.hands.flat(),
      ...draws.filter((draw) => !draw.replacement).map((draw) => draw.tile),
      ...unused.filter((id) => !dead.includes(id)),
    ];
  }
  return { ...file, pantheon: game };
}
