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

import { makeNewState } from '../CurrentState';
import { rulesets } from '../../rulesets/Rulesets';
import { revealedHands } from './revealedHands';

it('reveals only winners, tenpai players or the nine-terminals declarer, including kan robbery', () => {
  const round = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!).roundState;
  round.hands = { 1: [0, 4], 2: [8, 12], 3: [16, 20], 4: [24, 28] };
  round.discards = { 4: [32, 36] };
  const common = { roundIndex: 0, honbaCount: 0, riichi: [] };
  const wins = [1, 3].map((winnerId) => ({ winnerId, han: 1, fu: 30, yaku: {}, points: [] }));
  const ron: Ron = { ...common, type: 'ron', wins, loserId: 4 };
  expect(revealedHands(ron, round)).toEqual({
    1: { hand: [0, 4], winningTile: 36 },
    3: { hand: [16, 20], winningTile: 36 },
  });
  round.tileToRob = 55;
  expect(revealedHands(ron, round)[1].winningTile).toBe(55);
  expect(revealedHands({ ...common, ...wins[0], type: 'tsumo' }, round)).toEqual({
    1: { hand: [0, 4], drawnTile: 4 },
  });
  expect(revealedHands({ ...common, type: 'draw', tenpaiIds: [2, 3], points: [] }, round)).toEqual({
    2: { hand: [8, 12] },
    3: { hand: [16, 20] },
  });
  expect(revealedHands({ ...common, type: 'abortiveDraw', player: 2 }, round)).toEqual({
    2: { hand: [8, 12] },
  });
  expect(revealedHands({ ...common, type: 'abortiveDraw' }, round)).toEqual({});
  revealedHands(ron, round)[1].hand.pop();
  expect(round.hands[1]).toEqual([0, 4]);
});

it('identifies the actual tsumo draw even when it sorts before the closed hand', () => {
  const round = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!).roundState;
  round.hands[1] = [12, 8, 0];
  const status: Tsumo = {
    type: 'tsumo',
    winnerId: 1,
    roundIndex: 0,
    honbaCount: 0,
    riichi: [],
    han: 1,
    fu: 30,
    yaku: {},
    points: [],
  };
  expect(revealedHands(status, round)[1]).toEqual({ hand: [12, 8, 0], drawnTile: 0 });
});

it('scores only the public tenpai hands at an exhaustive draw', () => {
  const round = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!).roundState;
  round.hands = { 1: [0, 4], 2: [8, 12], 3: [16, 20], 4: [24, 28] };
  const waits = vi.fn((player: number) => [{ tileType: player, han: 0 }]);
  const status: Draw = {
    type: 'draw',
    roundIndex: 0,
    honbaCount: 0,
    riichi: [],
    tenpaiIds: [2, 3],
    points: [],
  };
  expect(revealedHands(status, round, waits)).toEqual({
    2: { hand: [8, 12], waits: [{ tileType: 2, han: 0 }] },
    3: { hand: [16, 20], waits: [{ tileType: 3, han: 0 }] },
  });
  expect(waits.mock.calls).toEqual([[2], [3]]);
  waits.mockClear();
  revealedHands(
    { type: 'abortiveDraw', player: 1, roundIndex: 0, honbaCount: 0, riichi: [] },
    round,
    waits
  );
  expect(waits).not.toHaveBeenCalled();
});
