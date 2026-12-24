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

/** East 4 in replay 8bd80fe7-2e05-43eb-9dad-254bdcda2963: two chi with the called tile last. */
function reportedRound() {
  const state = makeNewState([-3, 1, -1, -2], rulesets.get('Tenhou')!);
  state.currentRound = 3;
  state.roundState.hands[1] = [52, 70, 60, 61, 54, 64, 67];
  state.roundState.melds[1] = [
    { type: 'chi', tileIds: [29, 32, 26], takenId: 26, takenFrom: -3 },
    { type: 'chi', tileIds: [103, 106, 98], takenId: 98, takenFrom: -3 },
  ];
  state.roundState.discards = { 1: [76, 42, 5, 17, 88, 94], [-1]: [57] };
  state.roundState.currentMovePlayerIndex = 2;
  state.roundState.wall = [0, 1];
  // The replay's visible indicator is 3p; neither the hand nor its calls contain 4p dora.
  state.roundState.deadWall = [2, 3, 4, 6, 47, 7, 8, 9, 10, 11, 12, 13, 14, 15];
  return new RoundStateManager(state);
}

it.each(['ron', 'tsumo'] as const)(
  'scores the reported open Sanshoku as one han without Pinfu or Menzentsumo on %s',
  (outcome) => {
    const manager = reportedRound();
    let result: Ron | Tsumo | undefined;
    manager.onAction((action) => {
      if (action.type === 'ronDeclared' || action.type === 'tsumoDeclared') result = action.outcome;
    });
    if (outcome === 'ron') {
      expect(manager.checkCanDeclareRon(1)).toBe(true);
      manager.declareRon([1]);
    } else {
      manager.state.roundState.hands[1].push(57);
      manager.state.roundState.currentMovePlayerIndex = 1;
      expect(manager.checkCanDeclareTsumo()).toBe(true);
      manager.declareTsumo();
    }
    expect(result).toBeDefined();
    const win = result!.type === 'ron' ? result!.wins[0] : result!;
    expect(win.yaku).toEqual({ [Yaku.Sanshoku]: 1 });
    expect(win.han).toBe(1);
    expect(win.fu).toBe(30);
    expect(win.points).toEqual(
      outcome === 'ron'
        ? [{ from: -1, to: 1, amount: 1000 }]
        : [
            { from: -3, to: 1, amount: 500 },
            { from: -1, to: 1, amount: 300 },
            { from: -2, to: 1, amount: 300 },
          ]
    );
  }
);

it('uses open values in final-hand and discard wait previews for unsorted calls', () => {
  const manager = reportedRound();
  const waits = [
    { tileType: 14, han: 1 },
    { tileType: 17, han: 1 },
  ];
  expect(manager.getHandWaits(1)).toEqual(waits);
  manager.state.roundState.hands[1].push(0);
  expect(manager.getDiscardWaits(1, [0])).toEqual({ 0: waits });
});

it('does not offer Ron or Tsumo when the open hand only has a concealed-hand yaku', () => {
  const manager = reportedRound();
  // Replacing 789m with 123m removes Sanshoku; the remaining pinfu shape has no open yaku.
  manager.state.roundState.melds[1][0] = {
    type: 'chi',
    tileIds: [5, 8, 2],
    takenId: 2,
    takenFrom: -3,
  };
  expect(manager.checkCanDeclareRon(1)).toBe(false);
  manager.state.roundState.hands[1].push(57);
  manager.state.roundState.currentMovePlayerIndex = 1;
  expect(manager.checkCanDeclareTsumo()).toBe(false);
});
