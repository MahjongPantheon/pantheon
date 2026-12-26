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

import type { OnlineRank } from './tsclients/proto/frey.pb';
import { guestIdBoundary } from './guests';

/** Practice opponents keep their names across seat changes, locales and replays. */
export const isPracticeBotId = (id: number) => id === -1 || id === -2 || id === -3;
export const practiceBotName = (id: number) => (isPracticeBotId(id) ? `Eidolon ${-id}` : undefined);

/** Disjoint from practice bots (-1..-3), tournament people, and browser guests. */
export const isPoolBotId = (id: number) =>
  Number.isInteger(id) && id <= -1000 && id > guestIdBoundary;

export type PoolBotProfile = {
  id: number;
  name: string;
  characterId: string;
  rating: number;
  rank: OnlineRank;
  coins: number;
};

/** Do not leak server-only behavior settings through snapshots or lobby events. */
export const publicPoolBot = ({
  id,
  name,
  characterId,
  rating,
  rank,
  coins,
}: PoolBotProfile): PoolBotProfile => ({ id, name, characterId, rating, rank, coins });
