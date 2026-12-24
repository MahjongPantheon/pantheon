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

import type { PlayerInRating } from 'tsclients/proto/atoms.pb';

type RatingPlayer = Pick<PlayerInRating, 'rating' | 'gamesPlayed'>;

export type RatingOrderBy =
  | 'name'
  | 'rating'
  | 'games_and_rating'
  | 'avg_place'
  | 'avg_score'
  | 'team'
  | 'chips';

// Keep the API's ordering (including its secondary average-place sort) intact.
// Only rating-based views share places; other views retain their row numbers.
export function getRatingPlaces(
  players: readonly RatingPlayer[],
  orderBy: RatingOrderBy
): string[] {
  const places = players.map((_, index) => String(index + 1));
  if (orderBy !== 'rating' && orderBy !== 'games_and_rating') {
    return places;
  }

  const sharesPlace = (first: RatingPlayer, other: RatingPlayer) =>
    Math.abs(first.rating - other.rating) < 0.0001 &&
    (orderBy !== 'games_and_rating' || first.gamesPlayed === other.gamesPlayed);

  for (let start = 0; start < players.length;) {
    let end = start + 1;
    while (end < players.length && sharesPlace(players[start], players[end])) {
      end++;
    }
    if (end - start > 1) {
      places.fill(`${start + 1}-${end}`, start, end);
    }
    start = end;
  }
  return places;
}
