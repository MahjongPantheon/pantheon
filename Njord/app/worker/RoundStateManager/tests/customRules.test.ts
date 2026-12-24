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

it.each([false, true])('allows an open tanyao-only ron exactly when kuitan=%s', (kuitan) => {
  const state = makeNewState([1, 2, 3, 4], { ...rulesets.get('Tenhou')!, kuitan });
  state.roundState.hands[1] = notationToId('345p345s66p78s');
  state.roundState.melds[1] = [
    { type: 'chi', tileIds: notationToId('234m'), takenId: 4, takenFrom: 2 },
  ];
  state.roundState.currentMovePlayerIndex = 3;
  state.roundState.discards = { 1: [0], 4: notationToId('6s') };
  state.roundState.deadWall = Array(14).fill(124);
  state.roundState.wall = [0, 4];
  expect(!!new RoundStateManager(state).checkCanDeclareRon(1)).toBe(kuitan);
});

it.each([false, true])(
  'applies kiriage mangan at both rounding boundaries: %s',
  (kiriageMangan) => {
    for (const han of [3, 4]) {
      const state = makeNewState([1, 2, 3, 4], { ...rulesets.get('Tenhou')!, kiriageMangan });
      state.currentRound = han === 3 ? 4 : 0;
      state.roundState.hands[1] = notationToId(han === 3 ? '345p678s55z22z' : '234456m234s34p66s');
      state.roundState.melds[1] =
        han === 3 ? [{ type: 'ankan', tileIds: notationToId('2222m') }] : [];
      state.roundState.currentMovePlayerIndex = 3;
      state.roundState.discards = { 1: [0, 1], 4: [han === 3 ? 114 : 52] };
      state.roundState.riichi[1] = 2;
      state.roundState.deadWall = Array(14).fill(64);
      state.roundState.wall = [0, 4];
      const round = new RoundStateManager(state);
      let result: Ron | undefined;
      round.onAction((action) => {
        if (action.type === 'ronDeclared') result = action.outcome;
      });
      round.declareRon([1]);
      expect(result!.wins[0]).toMatchObject({
        han,
        fu: han === 3 ? 60 : 30,
        points: [{ from: 4, to: 1, amount: kiriageMangan ? 12000 : 11600 }],
      });
    }
  }
);

it.each([false, true])(
  'orders ron winners from the loser and applies atamahane=%s',
  (atamahane) => {
    const state = makeNewState([11, 22, 33, 44], { ...rulesets.get('Tenhou')!, atamahane });
    const round = new RoundStateManager(state);
    state.roundState.currentMovePlayerIndex = 2;
    state.roundState.wall = [0, 4];
    state.roundState.deadWall = Array(14).fill(100);
    state.roundState.discards = { 33: [52], 11: [0], 22: [0], 44: [0] };
    for (const player of [11, 22, 44]) {
      state.roundState.hands[player] = notationToId('123m123789s22z34p');
      state.roundState.melds[player] = [];
      state.roundState.riichi[player] = 1;
    }
    let result: Ron | undefined;
    round.onAction((action) => {
      if (action.type === 'ronDeclared') result = action.outcome;
    });
    round.declareRon([22, 11, 44]);
    expect(result?.wins.map((win) => win.winnerId)).toEqual(atamahane ? [44] : [44, 11, 22]);
  }
);

it.each([
  { tobi: true, points: 900, allowed: false },
  { tobi: true, points: 1000, allowed: true },
  { tobi: false, points: -1000, allowed: true },
])('gates low-score riichi only with bankruptcy: $tobi/$points', ({ tobi, points, allowed }) => {
  const state = makeNewState([1, 2, 3, 4], { ...rulesets.get('Tenhou')!, tobi });
  state.scores[1] = points;
  state.roundState.hands[1] = notationToId('123s333p444m222z14p');
  state.roundState.melds[1] = [];
  state.roundState.wall = [0, 1, 2, 3];
  expect(!!new RoundStateManager(state).checkCanDeclareRiichi()).toBe(allowed);
});

it.each([true, false])(
  'uses the configured kazoe limit for actual ron payments: %s',
  (kazoeYakuman) => {
    const state = makeNewState([1, 2, 3, 4], { ...rulesets.get('Tenhou')!, kazoeYakuman });
    state.roundState.currentMovePlayerIndex = 3;
    state.roundState.hands[1] = notationToId('222333444m77p66s');
    state.roundState.melds[1] = [];
    state.roundState.discards = { 1: [4], 4: [62] };
    state.roundState.riichi[1] = 1;
    state.roundState.deadWall = Array(14).fill(0);
    state.roundState.kanCount = 4;
    state.roundState.wall = [0, 4];
    const round = new RoundStateManager(state);
    let result: Ron | undefined;
    round.onAction((action) => {
      if (action.type === 'ronDeclared') result = action.outcome;
    });
    round.declareRon([1]);
    expect(result!.wins[0].han).toBeGreaterThanOrEqual(13);
    expect(result!.wins[0].points).toEqual([
      { from: 4, to: 1, amount: kazoeYakuman ? 48000 : 36000 },
    ]);
  }
);
