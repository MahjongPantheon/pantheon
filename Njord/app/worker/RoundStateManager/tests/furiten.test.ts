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

function manager(hand: string, discards: string) {
  const state = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
  state.roundState.hands[1] = notationToId(hand);
  state.roundState.discards[1] = notationToId(discards);
  return new RoundStateManager(state);
}
it('uses structural winning waits even without a yaku, including the pre-draw hand', () => {
  const round = manager('123m456p789s123s5z', '5z');
  expect(round.checkFuriten(1)).toBe(true);
  round.state.roundState.discards[1] = notationToId('4z');
  expect(round.checkFuriten(1)).toBe(false);
  round.state.roundState.discards[1] = notationToId('5z');
  const drawn = notationToId('9m')[0];
  round.state.roundState.hands[1].push(drawn);
  expect(round.checkFuriten(1, drawn)).toBe(true);
});
it('does not confuse improving tiles in a non-tenpai hand with winning waits', () => {
  const round = manager('147m147p147s1234z', '123456789m123456789p123456789s1234567z');
  expect(round.checkFuriten(1)).toBe(false);
});
it('includes a discarded tile subsequently taken into a meld and normalizes red fives', () => {
  const round = manager('123p456p789s123s5m', '1z');
  const red = 19;
  round.state.roundState.melds[2] = [
    { type: 'pon', tileIds: [17, 18, red], takenId: red, takenFrom: 1 },
  ];
  expect(round.checkFuriten(1)).toBe(true);
  round.state.roundState.melds[2][0] = { type: 'ankan', tileIds: [16, 17, 18, red] };
  expect(round.checkFuriten(1)).toBe(false);
  round.state.roundState.discards[1] = [red];
  expect(round.checkFuriten(1)).toBe(true);
});

it('keeps passed Ron furiten until the next draw, or until round end after Riichi', () => {
  const round = manager('123m456p789s123s5z', '4z');
  round.state.roundState.hands[2] = [];
  round.state.roundState.wall = [0, 1, 2];
  round.passRon(1);
  expect(round.checkFuriten(1)).toBe(true);
  round.takeNextTile(); // Player 2 draws, player 1 is still furiten.
  expect(round.checkFuriten(1)).toBe(true);
  round.state.roundState.currentMovePlayerIndex = 3;
  round.takeNextTile();
  expect(round.checkFuriten(1, 1)).toBe(false);
  round.state.roundState.riichi[1] = 1;
  round.passRon(1);
  round.state.roundState.deadWall = [4];
  round.takeReplacementTile();
  expect(round.checkFuriten(1)).toBe(true);
});
