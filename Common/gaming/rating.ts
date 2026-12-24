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

import type { OnlineRank } from '../tsclients/proto/frey.pb.js';

const promotion = [0, 100_000, 450_000, 900_000, 1_500_000, 3_000_000];
export const onlineRanks: OnlineRank[] = [
  'NOVICE',
  'ROOKIE',
  'ADVANCED',
  'EXPERT',
  'MASTER',
  'GRANDMASTER',
];
const demotion = [0, 0, 300_000, 600_000, 1_000_000, 2_000_000];
const placeBonuses = [
  [15_000, 5_000, 0, -10_000],
  [15_000, 5_000, 0, -10_000],
  [15_000, 5_000, -5_000, -15_000],
  [15_000, 5_000, -10_000, -20_000],
  [15_000, 0, -10_000, -30_000],
  [15_000, 0, -15_000, -40_000],
];

/** Store thousandths of a rating point as integers, without rounding score differences. */
export function advanceOnlineRating(
  points: number,
  rank: OnlineRank,
  scoreDelta: number,
  place: number
) {
  const currentRank = onlineRanks.indexOf(rank);
  let bonus = scoreDelta + placeBonuses[currentRank][place - 1];
  if (rank === 'NOVICE') bonus = Math.max(0, bonus);
  const floor = rank === 'ROOKIE' ? Math.min(points, 300_000) : currentRank > 1 ? 300_000 : points;
  const after = Math.max(floor, points + bonus);
  let nextRank = currentRank;
  while (nextRank < 5 && after >= promotion[nextRank + 1]) nextRank++;
  while (
    nextRank > 1 &&
    (nextRank === 2 ? after <= demotion[nextRank] : after < demotion[nextRank])
  )
    nextRank--;
  return { points: after, rank: onlineRanks[nextRank] };
}

export function ratingBounds(rank: OnlineRank) {
  const index = onlineRanks.indexOf(rank);
  return { min: demotion[index] / 1000, max: index < 5 ? promotion[index + 1] / 1000 : undefined };
}

export const rankEntryRating = (rank: OnlineRank) => promotion[onlineRanks.indexOf(rank)] / 1000;
