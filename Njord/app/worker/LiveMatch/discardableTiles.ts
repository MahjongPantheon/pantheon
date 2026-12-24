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

import type { CurrentState } from '../CurrentState';

export function afterChiDiscards(hand: number[], meld: MeldChi) {
  const called = Math.floor(meld.takenId / 4);
  const consumed = meld.tileIds.filter((id) => id !== meld.takenId).map((id) => Math.floor(id / 4));
  const forbidden = new Set([called]);
  for (let value = Math.floor(called / 9) * 9; value < Math.floor(called / 9) * 9 + 9; value++) {
    const sequence = [...consumed, value].sort((a, b) => a - b);
    if (new Set(sequence).size === 3 && sequence[2] - sequence[0] === 2) forbidden.add(value);
  }
  return hand.filter((id) => !meld.tileIds.includes(id) && !forbidden.has(Math.floor(id / 4)));
}

/** Legal physical discards for the receiving player's outstanding discard request. */
export function discardableTiles(state: CurrentState, player: number, request: EgressAction) {
  const hand = state.roundState.hands[player] ?? [];
  if (request.type === 'egress_tileTaken' && request.player === player)
    return state.roundState.riichi[player] === undefined
      ? [...hand]
      : hand.filter((id) => id === request.status.takenTile);
  if (
    request.type === 'meldDeclared' &&
    request.player === player &&
    ['chi', 'pon'].includes(request.meld.type)
  )
    return request.meld.type === 'chi' ? afterChiDiscards(hand, request.meld) : [...hand];
  return undefined;
}

export function legalChiOffers(
  state: CurrentState,
  player: number,
  action: EgressAction
): EgressAction {
  if (action.type !== 'egress_tileDiscarded' || !Array.isArray(action.status.canChi)) return action;
  const options = action.status.canChi.filter(
    (ids) =>
      afterChiDiscards(state.roundState.hands[player] ?? [], {
        type: 'chi',
        tileIds: [...ids, action.status.discardedTile],
        takenId: action.status.discardedTile,
        takenFrom: action.player,
      }).length > 0
  );
  return { ...action, status: { ...action.status, canChi: options.length ? options : false } };
}
