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

import { Yaku } from 'riichi-rs-node';
import { RoundStateManager } from '../RoundStateManager';
import { makeNewState } from '../../CurrentState';
import { rulesets } from '../../../rulesets/Rulesets';
import { notationToId } from '../../../util/notationToId';

function declaration(seat: number, previousDiscards: number[] = [], melds: Meld[] = []) {
  const state = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
  state.roundState.currentMovePlayerIndex = seat;
  state.roundState.wall = [130, 131];
  state.roundState.deadWall = notationToId('11112222333344z');
  state.roundState.hands[seat + 1] = notationToId('1234569m789p123s4p');
  state.roundState.discards[seat + 1] = previousDiscards;
  state.roundState.melds[4] = melds;
  const round = new RoundStateManager(state);
  round.discardTile(notationToId('9m')[0], true);
  return round;
}

describe.each([0, 1, 2, 3])('double riichi from seat %i', (seat) => {
  it.each(['ron', 'tsumo'] as const)(
    'scores two han for a first-discard declaration on %s',
    (win) => {
      const round = declaration(seat);
      const player = seat + 1;
      let result: Pick<Tsumo, 'han' | 'yaku'> | undefined;
      round.onAction((action) => {
        if (action.type === 'tsumoDeclared') result = action.outcome;
        if (action.type === 'ronDeclared') result = action.outcome.wins[0];
      });
      if (win === 'tsumo') {
        round.state.roundState.hands[player].push(49); // Second physical 4p completes the pair.
        round.declareTsumo();
      } else {
        const discarder = (seat + 1) % 4;
        round.state.roundState.currentMovePlayerIndex = discarder;
        round.state.roundState.discards[discarder + 1] = [49];
        round.declareRon([player]);
      }
      expect(result?.yaku[Yaku.DaburuRiichi]).toBe(2);
      expect(result?.yaku[Yaku.Riichi]).toBeUndefined();
      expect(result?.han).toBe(win === 'tsumo' ? 4 : 3); // Double riichi, ippatsu, optional tsumo.
    }
  );
});

it('keeps a later declaration as ordinary riichi', () => {
  const round = declaration(0, [100]);
  expect(round.state.roundState.doubleRiichi[1]).toBe(false);
});

it.each<Meld>([
  { type: 'chi', tileIds: [0, 4, 8], takenId: 0, takenFrom: 3 },
  { type: 'pon', tileIds: [0, 1, 2], takenId: 0, takenFrom: 3 },
  { type: 'ankan', tileIds: [0, 1, 2, 3] },
])('does not award double riichi after an earlier $type', (meld) => {
  const round = declaration(0, [], [meld]);
  expect(round.state.roundState.doubleRiichi[1]).toBe(false);
});
