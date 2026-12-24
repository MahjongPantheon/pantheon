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

import { validReaction } from './validReaction';
import { makeNewState } from '../CurrentState';
import { rulesets } from '../../rulesets/Rulesets';

const state = () => {
  const value = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
  value.roundState.hands[2] = [4, 8, 16, 20, 124, 125, 126];
  return value;
};
const request: ActionEgressTileDiscarded = {
  type: 'egress_tileDiscarded',
  player: 1,
  status: {
    discardedTile: 12,
    canRon: false,
    canChi: [
      [4, 8],
      [8, 16],
      [16, 20],
    ],
    canPon: false,
    canKan: false,
    isRiichi: false,
    isFuriten: false,
  },
};
it('accepts every offered chi and rejects forged sets, duplicate tiles and a different source', () => {
  for (const ids of request.status.canChi as number[][])
    expect(
      validReaction(state(), request, {
        type: 'declareMeld',
        player: 2,
        meld: { type: 'chi', tileIds: [...ids, 12], takenId: 12, takenFrom: 1 },
      })
    ).toBe(true);
  for (const tileIds of [
    [4, 16, 12],
    [4, 4, 12],
    [4, 8],
    [4, 8, 12, 20],
  ])
    expect(
      validReaction(state(), request, {
        type: 'declareMeld',
        player: 2,
        meld: { type: 'chi', tileIds, takenId: 12, takenFrom: 1 },
      })
    ).toBe(false);
  expect(
    validReaction(state(), request, {
      type: 'declareMeld',
      player: 2,
      meld: { type: 'chi', tileIds: [4, 8, 12], takenId: 12, takenFrom: 3 },
    })
  ).toBe(false);
});
it('requires exactly four physical tiles for daiminkan and respects riichi', () => {
  const value = state();
  const kan = { ...request, status: { ...request.status, discardedTile: 127, canKan: true } };
  const reaction: IngressReactionDeclareMeld = {
    type: 'declareMeld',
    player: 2,
    meld: { type: 'daiminkan', tileIds: [124, 125, 126, 127], takenId: 127, takenFrom: 1 },
  };
  expect(validReaction(value, kan, reaction)).toBe(true);
  value.roundState.riichi[2] = 1;
  expect(validReaction(value, kan, reaction)).toBe(false);
});
it('allows riichi only for server-offered discards and locks the hand afterwards', () => {
  const value = state();
  const taken: ActionEgressTileTaken = {
    type: 'egress_tileTaken',
    player: 2,
    status: {
      firstTake: false,
      takenTile: 4,
      canRiichi: { 8: [1] },
      canAnkan: false,
      canShominkan: false,
      canAbort: false,
      canTsumo: false,
    },
  };
  expect(
    validReaction(value, taken, { type: 'discardTile', player: 2, tile: 8, riichi: true })
  ).toBe(true);
  expect(
    validReaction(value, taken, { type: 'discardTile', player: 2, tile: 4, riichi: true })
  ).toBe(false);
  value.roundState.riichi[2] = 1;
  expect(validReaction(value, taken, { type: 'discardTile', player: 2, tile: 8 })).toBe(false);
  expect(validReaction(value, taken, { type: 'discardTile', player: 2, tile: 4 })).toBe(true);
  expect(validReaction(value, request, { type: 'declareRon', player: 2 })).toBe(false);
});
