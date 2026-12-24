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

import { afterChiDiscards, discardableTiles } from './discardableTiles';
import type { CurrentState } from '../CurrentState';

const sameTiles = (a: number[], b: number[]) =>
  a.length === b.length &&
  [...a].sort((x, y) => x - y).every((v, i) => v === [...b].sort((x, y) => x - y)[i]);

/** Validate against the server-held request, never the echoed client status. */
export function validReaction(
  state: CurrentState,
  request: EgressActionRequiringResponse,
  reaction: PlayerIngressReaction
): boolean {
  const hand = state.roundState.hands[reaction.player] ?? [];
  const riichi = state.roundState.riichi[reaction.player] !== undefined;
  if (request.type === 'egress_endOfRoundConfirmation') return reaction.type === 'confirm';
  if (request.type === 'egress_tileTaken' || request.type === 'meldDeclared') {
    if (reaction.type === 'discardTile') {
      if (!discardableTiles(state, reaction.player, request)?.includes(reaction.tile)) return false;
      if (request.type === 'meldDeclared') return !reaction.riichi;
      if (riichi) return reaction.tile === request.status.takenTile && !reaction.riichi;
      return (
        !reaction.riichi ||
        (typeof request.status.canRiichi === 'object' &&
          Object.hasOwn(request.status.canRiichi, reaction.tile))
      );
    }
    if (request.type !== 'egress_tileTaken') return false;
    if (reaction.type === 'declareTsumo') return request.status.canTsumo;
    if (reaction.type === 'declareKyushukyuhai') return request.status.canAbort;
    if (reaction.type !== 'declareMeld') return false;
    const meld = reaction.meld;
    if (meld.type === 'ankan')
      return (
        Array.isArray(request.status.canAnkan) &&
        request.status.canAnkan.some((ids) => sameTiles(ids, meld.tileIds))
      );
    if (meld.type === 'shominkan')
      return (
        Array.isArray(request.status.canShominkan) &&
        request.status.canShominkan.some(
          ([ids, upgrade]) =>
            upgrade === meld.upgradeTileId && sameTiles([...ids, upgrade], meld.tileIds)
        )
      );
    return false;
  }
  if (reaction.type === 'pass') return true;
  if (reaction.type === 'declareRon') return request.status.canRon && !request.status.isFuriten;
  if (request.type !== 'egress_tileDiscarded' || reaction.type !== 'declareMeld' || riichi)
    return false;
  const meld = reaction.meld;
  if (
    meld.type === 'ankan' ||
    meld.type === 'shominkan' ||
    meld.takenFrom !== request.player ||
    meld.takenId !== request.status.discardedTile
  )
    return false;
  const own = meld.tileIds.filter((tile) => tile !== meld.takenId);
  if (
    !meld.tileIds.includes(meld.takenId) ||
    new Set(meld.tileIds).size !== meld.tileIds.length ||
    own.some((tile) => !hand.includes(tile))
  )
    return false;
  if (meld.type === 'daiminkan')
    return (
      request.status.canKan &&
      own.length === 3 &&
      own.every((tile) => Math.floor(tile / 4) === Math.floor(meld.takenId / 4))
    );
  const options = meld.type === 'chi' ? request.status.canChi : request.status.canPon;
  return (
    Array.isArray(options) &&
    options.some((ids) => sameTiles(ids, own)) &&
    (meld.type !== 'chi' || afterChiDiscards(hand, meld).length > 0)
  );
}
