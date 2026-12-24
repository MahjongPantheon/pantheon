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
import { makeNewState, deserializeState, serializeState } from '../../CurrentState';
import { GameStateManager } from '../../GameManager/GameStateManager';
import { rulesets } from '../../../rulesets/Rulesets';
import { notationToId } from '../../../util/notationToId';

const winningTile = 49; // 4p, alongside the winners' other physical copies.

function declaration(tile = winningTile) {
  const state = makeNewState([1, 2, 3, 4], { ...rulesets.get('Tenhou')!, atamahane: false });
  state.riichiCount = 2; // Deposits carried over from earlier rounds.
  state.roundState.wall = [133, 134, 135];
  state.roundState.deadWall = notationToId('123z556677p567s56m');
  state.roundState.discards = { 1: [], 2: [112], 3: [116], 4: [120] };
  state.roundState.hands = {
    1: [...notationToId('123456m123s789s1z'), tile],
    2: notationToId('123m123p123s555z4p'),
    3: [...notationToId('789m789p789s666z'), 50],
    4: notationToId('456m456p456s12z99m').map((id) => (id >= 32 && id <= 33 ? id + 1 : id)),
  };
  state.roundState.riichi[4] = 1; // An earlier declaration this round.
  const round = new RoundStateManager(state);
  round.discardTile(tile, true);
  expect(state.roundState.riichi[1]).toBe(1);
  return round;
}

function settle(round: RoundStateManager, winners: number[]) {
  const results: ActionEgressEndOfRoundConfirmation[] = [];
  const game = new GameStateManager('riichi-deposit', round.state, (_player, _match, action) => {
    if (action.type === 'egress_endOfRoundConfirmation') results.push(action);
  });
  game.roundState = round;
  round.onAction((action) => game._processRoundAction(action));
  round.declareRon(winners);
  expect(results).toHaveLength(4);
  expect(results.every((result) => JSON.stringify(result) === JSON.stringify(results[0]))).toBe(
    true
  );
  return results[0];
}

it.each([{ winners: [2] }, { winners: [2, 3] }])(
  'returns a declaration-discard deposit on Ron by $winners and preserves earlier deposits',
  ({ winners }) => {
    const round = declaration();
    const result = settle(round, winners);
    expect(result.status).toMatchObject({ type: 'ron', riichi: [4] });
    expect(result.settlement.scores[1]).toEqual({
      before: 25000,
      change: -5200 * winners.length,
      after: 25000 - 5200 * winners.length,
    });
    expect(result.settlement.scores[2].change).toBe(8200);
    expect(result.settlement.scores[3].change).toBe(winners.includes(3) ? 5200 : 0);
    expect(result.settlement.scores[4].change).toBe(-1000);
    expect(result.settlement.riichiPool).toEqual({ before: 2000, after: 0 });
    expect(round.state.roundState.riichi).toEqual({ 4: 1 });
  }
);

it('keeps the declaration pending when reconstructing the round before Ron', () => {
  const round = declaration();
  const restored = new RoundStateManager(deserializeState(serializeState(round.state)));
  expect(settle(restored, [2]).settlement.scores[1].change).toBe(-5200);
});

it.each(['pass', 'pon'] as const)(
  'charges an accepted deposit after %s even if the player later deals into Ron',
  (response) => {
    const round = declaration(32); // 9m is safe; the later 4p discard loses.
    if (response === 'pon') round.declarePon(4, [33, 34]);
    else {
      round.takeNextTile();
      round.discardTile(round.state.roundState.hands[2].at(-1)!);
    }
    round.state.roundState.currentMovePlayerIndex = 0;
    round.state.roundState.hands[1].push(winningTile);
    round.discardTile(winningTile);
    const result = settle(round, [2]);
    expect(result.status).toMatchObject({ type: 'ron', riichi: [1, 4] });
    expect(result.settlement.scores[1].change).toBe(-6200);
    expect(result.settlement.scores[2].change).toBe(9200);
    expect(result.settlement.scores[4].change).toBe(-1000);
    expect(round.state.roundState.riichi[1]).toBe(1);
  }
);
