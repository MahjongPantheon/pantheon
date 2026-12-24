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

import type { ReplayFrame } from '../../../Common/replay/model';

const orphans = [0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33];

/** Complete the concealed part; declared melds have already been removed from it. */
function complete(counts: number[], remaining: number, pair = false): boolean {
  if (!remaining) return pair;
  const first = counts.findIndex((count) => count > 0);
  if (!pair && counts[first] >= 2) {
    counts[first] -= 2;
    const won = complete(counts, remaining - 2, true);
    counts[first] += 2;
    if (won) return true;
  }
  if (counts[first] >= 3) {
    counts[first] -= 3;
    const won = complete(counts, remaining - 3, pair);
    counts[first] += 3;
    if (won) return true;
  }
  if (first < 27 && first % 9 < 7 && counts[first + 1] && counts[first + 2]) {
    counts[first]--;
    counts[first + 1]--;
    counts[first + 2]--;
    const won = complete(counts, remaining - 3, pair);
    counts[first]++;
    counts[first + 1]++;
    counts[first + 2]++;
    if (won) return true;
  }
  return false;
}

/** Structural waits, matching the waits displayed by hand previews, including special hands. */
export function handWaits(hand: number[], melds: Meld[]): Set<number> {
  const waits = new Set<number>();
  if (hand.length !== 13 - melds.length * 3) return waits;
  const counts = Array<number>(34).fill(0);
  for (const id of hand) {
    if (!Number.isInteger(id) || id < 0 || id >= 136) return waits;
    counts[Math.floor(id / 4)]++;
  }
  const owned = [...counts];
  for (const meld of melds) for (const id of meld.tileIds) owned[Math.floor(id / 4)]++;
  for (let type = 0; type < 34; type++) {
    if (owned[type] >= 4) continue;
    counts[type]++;
    const sevenPairs = !melds.length && counts.filter((count) => count === 2).length === 7;
    const thirteenOrphans =
      !melds.length &&
      orphans.every((orphan) => counts[orphan] > 0) &&
      orphans.some((orphan) => counts[orphan] === 2);
    if (sevenPairs || thirteenOrphans || complete(counts, hand.length + 1)) waits.add(type);
    counts[type]--;
  }
  return waits;
}

/** Keep the pre-draw wait while a drawn tile is separate from the rest of the hand. */
export function frameWaits(frame: ReplayFrame): Set<number>[] {
  return frame.hands.map((hand, seat) =>
    handWaits(
      frame.drawn?.seat === seat ? hand.filter((id) => id !== frame.drawn!.tile) : hand,
      frame.melds[seat]
    )
  );
}
