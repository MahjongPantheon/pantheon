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

import { RoundStateManager } from '../RoundStateManager';
import { makeNewState } from '../../CurrentState';
import { rulesets } from '../../../rulesets/Rulesets';
import { notationToId } from '../../../util/notationToId';
import { revealedHands } from '../../LiveMatch/revealedHands';
import { Yaku } from 'riichi-rs-node';

it.each([
  ['ron', true, 55, true, 3],
  ['ron', true, 52, true, 2],
  ['tsumo', true, 55, true, 3],
  ['chankan', true, 55, true, 3],
  ['ron', false, 55, true, 0],
  ['tsumo', false, 55, true, 0],
  ['ron', true, 52, false, 0],
] as const)(
  'counts physical red fives for %s (enabled=%s, winning=%s, reds=%s)',
  (outcome, enabled, winningTile, reds, expected) => {
    const state = makeNewState([1, 2, 3, 4], { ...rulesets.get('Tenhou')!, akadora: enabled });
    const round = new RoundStateManager(state);
    const hand = notationToId('345567m34p22z').map((id) => (reds && id === 16 ? 19 : id));
    state.roundState.hands[1] = [...hand];
    state.roundState.melds[1] = [
      { type: 'ankan', tileIds: reds ? [88, 89, 90, 91] : [92, 93, 94, 95] },
    ];
    state.roundState.kanCount = 1;
    state.roundState.deadWall = Array(14).fill(100);
    state.roundState.wall = [0, 4];
    state.roundState.riichi[1] = 1;
    state.roundState.discards = { 1: [0, 4], 4: [winningTile] };
    state.roundState.currentMovePlayerIndex = 3;
    let result: Ron | Tsumo | undefined;
    round.onAction((action) => {
      if (action.type === 'ronDeclared' || action.type === 'tsumoDeclared') result = action.outcome;
    });
    if (outcome === 'tsumo') {
      state.roundState.currentMovePlayerIndex = 0;
      state.roundState.hands[1].push(winningTile);
      round.declareTsumo();
    } else {
      if (outcome === 'chankan') {
        state.roundState.tileToRob = winningTile;
        state.roundState.discards[4] = [20];
      }
      round.declareRon([1], outcome === 'chankan');
    }
    expect(result).toBeDefined();
    const win = result!.type === 'ron' ? result!.wins[0] : result!;
    expect(win.yaku[Yaku.Akadora] ?? 0).toBe(expected);
    const reveal = revealedHands(result!, state.roundState)[1];
    expect(reveal.hand).toEqual(outcome === 'tsumo' ? [...hand, winningTile] : hand);
    expect(reveal.winningTile ?? reveal.drawnTile).toBe(winningTile);
    if (reds) expect(reveal.hand).toContain(19);
  }
);
