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

import { GameStateManager } from '../GameStateManager';
import { makeNewState } from '../../CurrentState';
import { rulesets } from '../../../rulesets/Rulesets';

function fixture(tonpuusen = false, agariyame = false, tobi = false) {
  const state = makeNewState([11, 22, 33, 44], {
    ...rulesets.get('Tenhou')!,
    playAdditionalRounds: false,
    tonpuusen,
    agariyame,
    tobi,
    startPoints: 40000,
  });
  const actions: EgressAction[] = [];
  const engine = new GameStateManager('custom', state, (_p, _g, action) => actions.push(action));
  return { state, engine, actions };
}

it('starts every player at the event’s configured points', () => {
  expect(fixture().state.scores).toEqual({ 11: 40000, 22: 40000, 33: 40000, 44: 40000 });
});

it.each([false, true])('ends after the final non-dealer win, tonpuusen=%s', (tonpuusen) => {
  const { state, engine, actions } = fixture(tonpuusen);
  state.currentRound = tonpuusen ? 3 : 7;
  engine._processRoundAction({
    type: 'tsumoDeclared',
    moveIdx: 1,
    outcome: {
      type: 'tsumo',
      roundIndex: state.currentRound,
      honbaCount: 0,
      riichi: [],
      winnerId: 11,
      han: 1,
      fu: 30,
      yaku: {},
      points: [],
    },
  });
  expect(
    actions.filter((a) => a.type === 'egress_endOfRoundConfirmation').every((a) => a.sessionEnded)
  ).toBe(true);
  engine.nextRound();
  expect(actions.some((a) => a.type === 'egress_finalDataReady')).toBe(true);
});

it.each([
  { agariyame: false, lead: 100, outcome: 'tsumo', ended: false },
  { agariyame: true, lead: 100, outcome: 'tsumo', ended: true },
  { agariyame: true, lead: 0, outcome: 'tsumo', ended: false },
  { agariyame: true, lead: -100, outcome: 'tsumo', ended: false },
  { agariyame: true, lead: 100, outcome: 'draw', ended: true },
  { agariyame: false, lead: 100, outcome: 'draw', ended: false },
  { agariyame: true, lead: 100, outcome: 'abort', ended: false },
])(
  'handles the final dealer: $outcome / agariyame=$agariyame / lead=$lead',
  ({ agariyame, lead, outcome, ended }) => {
    const { state, engine, actions } = fixture(false, agariyame);
    state.currentRound = 7;
    state.scores[44] += lead;
    const common = { roundIndex: 7, honbaCount: 0, riichi: [] };
    if (outcome === 'tsumo')
      engine._processRoundAction({
        type: 'tsumoDeclared',
        moveIdx: 1,
        outcome: {
          ...common,
          type: 'tsumo',
          winnerId: 44,
          han: 1,
          fu: 30,
          yaku: {},
          points: [],
        },
      });
    else if (outcome === 'draw')
      engine._processRoundAction({
        type: 'drawDeclared',
        moveIdx: 1,
        outcome: {
          ...common,
          type: 'draw',
          tenpaiIds: [44],
          points: [],
        },
      });
    else
      engine._processRoundAction({
        type: 'abortDeclared',
        moveIdx: 1,
        outcome: {
          ...common,
          type: 'abortiveDraw',
          player: 44,
        },
      });
    expect(state.currentRound).toBe(7);
    expect(
      actions
        .filter((a) => a.type === 'egress_endOfRoundConfirmation')
        .every((a) => a.sessionEnded === ended)
    ).toBe(true);
  }
);

it.each([
  { tobi: false, score: -100, ended: false },
  { tobi: true, score: -100, ended: true },
  { tobi: true, score: 0, ended: false },
])('bankruptcy: $tobi/$score', ({ tobi, score, ended }) => {
  const { state, engine, actions } = fixture(false, false, tobi);
  state.scores[22] = score + 1000;
  engine._processRoundAction({
    type: 'tsumoDeclared',
    moveIdx: 1,
    outcome: {
      type: 'tsumo',
      roundIndex: 0,
      honbaCount: 0,
      riichi: [],
      winnerId: 11,
      han: 1,
      fu: 30,
      yaku: {},
      points: [{ from: 22, to: 11, amount: 1000 }],
    },
  });
  expect(
    actions
      .filter((a) => a.type === 'egress_endOfRoundConfirmation')
      .every((a) => a.sessionEnded === ended)
  ).toBe(true);
});
