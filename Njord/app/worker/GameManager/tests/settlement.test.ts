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
import { RoundStateManager } from '../../RoundStateManager/RoundStateManager';

const common = { roundIndex: 0, honbaCount: 2, riichi: [4] };

it.each([0, 2, 4])(
  'publishes only opened physical dora and ura indicators after %s kans',
  (kanCount) => {
    const state = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
    state.roundState.deadWall = Array.from({ length: 14 }, (_, index) => 80 + index);
    state.roundState.kanCount = kanCount;
    const emitted: ActionEgressEndOfRoundConfirmation[] = [];
    const manager = new GameStateManager('indicators', state, (_player, _game, action) => {
      if (action.type === 'egress_endOfRoundConfirmation') emitted.push(action);
    });
    manager.roundState = new RoundStateManager(state);
    const status: Ron = {
      ...common,
      type: 'ron',
      loserId: 4,
      riichi: [1],
      wins: [{ winnerId: 1, han: 1, fu: 30, yaku: {}, points: [] }],
    };
    manager.requestPlayersEndOfRoundConfirmation(status, []);
    const dora = Array.from({ length: kanCount + 1 }, (_, index) => 84 - kanCount + index * 2);
    const ura = dora.map((id) => id + 1);
    expect(emitted[0].deadWall).toEqual({ dora, ura });
    manager.requestPlayersEndOfRoundConfirmation({ ...status, riichi: [4] }, []);
    expect(emitted.at(-1)!.deadWall).toEqual({ dora });
    state.roundState.deadWall.fill(0);
    expect(emitted[0].deadWall).toEqual({ dora, ura });
  }
);
const cases: Array<{
  action: ActionRonDeclared | ActionTsumoDeclared | ActionDrawDeclared | ActionAbortDeclared;
  changes: number[];
  poolAfter: number;
}> = [
  {
    action: {
      type: 'ronDeclared',
      moveIdx: 1,
      outcome: {
        ...common,
        type: 'ron',
        loserId: 2,
        wins: [
          { winnerId: 1, han: 3, fu: 40, yaku: {}, points: [{ from: 2, to: 1, amount: 8000 }] },
        ],
      },
    },
    changes: [11600, -8600, 0, -1000],
    poolAfter: 0,
  },
  {
    action: {
      type: 'tsumoDeclared',
      moveIdx: 1,
      outcome: {
        ...common,
        type: 'tsumo',
        winnerId: 1,
        han: 3,
        fu: 40,
        yaku: {},
        points: [2, 3, 4].map((from) => ({ from, to: 1, amount: 2000 })),
      },
    },
    changes: [9600, -2200, -2200, -3200],
    poolAfter: 0,
  },
  {
    action: {
      type: 'drawDeclared',
      moveIdx: 1,
      outcome: {
        ...common,
        type: 'draw',
        tenpaiIds: [1],
        points: [2, 3, 4].map((from) => ({ from, to: 1, amount: 1000 })),
      },
    },
    changes: [3000, -1000, -1000, -2000],
    poolAfter: 3000,
  },
  {
    action: {
      type: 'abortDeclared',
      moveIdx: 1,
      outcome: { ...common, type: 'abortiveDraw', player: 1 },
    },
    changes: [0, 0, 0, -1000],
    poolAfter: 3000,
  },
];
it.each(cases)(
  'publishes exact immutable balances after $action.type including honba and riichi',
  ({ action, changes, poolAfter }) => {
    const state = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
    state.honbaCount = 2;
    state.riichiCount = 2;
    const emitted: EgressAction[] = [];
    const manager = new GameStateManager('settlement', state, (_player, _game, emittedAction) =>
      emitted.push(emittedAction)
    );
    manager._processRoundAction(action);
    const results = emitted.filter((value) => value.type === 'egress_endOfRoundConfirmation');
    expect(results).toHaveLength(4);
    const settlement = results[0].settlement;
    state.players.forEach((id, index) =>
      expect(settlement.scores[id]).toEqual({
        before: 25000,
        change: changes[index],
        after: 25000 + changes[index],
      })
    );
    expect(settlement.riichiPool).toEqual({ before: 2000, after: poolAfter });
    expect(
      Object.values(settlement.scores).reduce((sum, row) => sum + row.change, 0) + poolAfter - 2000
    ).toBe(0);
    state.scores[1] = 0;
    expect(settlement.scores[1].after).toBe(25000 + changes[0]);
  }
);

it.each([
  { tonpuusen: true, round: 3, score: 31000, ended: false },
  { tonpuusen: true, round: 4, score: 30000, ended: true },
  { tonpuusen: true, round: 4, score: 31000, ended: true },
  { tonpuusen: true, round: 8, score: 25000, ended: true },
  { tonpuusen: false, round: 7, score: 31000, ended: false },
  { tonpuusen: false, round: 8, score: 31000, ended: true },
  { tonpuusen: false, round: 12, score: 25000, ended: true },
])(
  'marks final round results consistently with session completion: $tonpuusen/$round/$score',
  ({ tonpuusen, round, score, ended }) => {
    const state = makeNewState([1, 2, 3, 4], { ...rulesets.get('Tenhou')!, tonpuusen });
    state.currentRound = round;
    state.scores[1] = score;
    const emitted: EgressAction[] = [];
    const manager = new GameStateManager('final', state, (_player, _game, action) =>
      emitted.push(action)
    );
    manager.requestPlayersEndOfRoundConfirmation(
      { type: 'abortiveDraw', roundIndex: round, honbaCount: 0, riichi: [], player: 1 },
      []
    );
    expect(
      emitted
        .filter((action) => action.type === 'egress_endOfRoundConfirmation')
        .every((action) => action.sessionEnded === ended)
    ).toBe(true);
    manager._stopBeforeOccurrence.handsReady = 1;
    manager.nextRound();
    expect(emitted.some((action) => action.type === 'egress_finalDataReady')).toBe(ended);
  }
);
