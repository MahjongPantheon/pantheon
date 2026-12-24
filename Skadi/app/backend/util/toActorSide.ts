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

import { ActorSide } from '../../types';

export function toActorSide(
  actorSide: number,
  playersList: number[],
  currentPlayer: number
): ActorSide {
  if (actorSide === currentPlayer) {
    return undefined;
  }
  const actorIdx = playersList.indexOf(actorSide);
  const currentIdx = playersList.indexOf(currentPlayer);
  if (actorIdx < 0 || currentIdx < 0) return undefined;
  const offset = (actorIdx - currentIdx + playersList.length) % playersList.length;
  if (offset === 1) {
    return 'shimocha';
  }
  if (offset === 3) {
    return 'kamicha';
  }
  return 'toimen';
}
