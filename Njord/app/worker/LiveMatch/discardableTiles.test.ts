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

import { afterChiDiscards, discardableTiles, legalChiOffers } from './discardableTiles';
import { validReaction } from './validReaction';
import { makeNewState } from '../CurrentState';
import { rulesets } from '../../rulesets/Rulesets';

const chi: MeldChi = { type: 'chi', tileIds: [0, 4, 8], takenId: 0, takenFrom: 1 };
it('forbids the called type and alternative closed sequence after chi, including red copies', () => {
  expect(afterChiDiscards([1, 4, 8, 12, 13, 16, 36], chi)).toEqual([16, 36]);
  expect(
    afterChiDiscards([4, 8, 12, 13, 16, 19, 36], {
      type: 'chi',
      tileIds: [8, 12, 16],
      takenId: 16,
      takenFrom: 1,
    })
  ).toEqual([13, 36]);
  expect(afterChiDiscards([0, 4, 8, 9, 12], { ...chi, takenId: 4 })).toEqual([9, 12]);
});
it('supplies private legal IDs and rejects forged post-chi and riichi discards', () => {
  const state = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
  state.roundState.hands[2] = [1, 12, 16, 36];
  const request: ActionMeldDeclared = { type: 'meldDeclared', player: 2, meld: chi, moveIdx: 1 };
  expect(discardableTiles(state, 2, request)).toEqual([16, 36]);
  expect(discardableTiles(state, 3, request)).toBeUndefined();
  expect(validReaction(state, request, { type: 'discardTile', player: 2, tile: 12 })).toBe(false);
  expect(validReaction(state, request, { type: 'discardTile', player: 2, tile: 16 })).toBe(true);
  const draw: ActionEgressTileTaken = {
    type: 'egress_tileTaken',
    player: 2,
    status: {
      takenTile: 36,
      firstTake: false,
      canTsumo: false,
      canRiichi: false,
      canAnkan: false,
      canShominkan: false,
      canAbort: false,
    },
  };
  state.roundState.riichi[2] = 1;
  expect(discardableTiles(state, 2, draw)).toEqual([36]);
  expect(validReaction(state, draw, { type: 'discardTile', player: 2, tile: 16 })).toBe(false);
});
it('does not offer a chi that would leave no legal discard', () => {
  const state = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
  state.roundState.hands[2] = [4, 8, 12, 13];
  const action: ActionEgressTileDiscarded = {
    type: 'egress_tileDiscarded',
    player: 1,
    status: {
      discardedTile: 0,
      canChi: [[4, 8]],
      canPon: false,
      canKan: false,
      canRon: false,
      isFuriten: false,
      isRiichi: false,
    },
  };
  const offered = legalChiOffers(state, 2, action) as ActionEgressTileDiscarded;
  expect(offered.status.canChi).toBe(false);
});
