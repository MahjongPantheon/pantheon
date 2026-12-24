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

import { Tile, Yaku } from 'riichi-rs-node';
import { RoundStateManager } from '../RoundStateManager';
import { makeNewState } from '../../CurrentState';
import { rulesets } from '../../../rulesets/Rulesets';
import { notationToId } from '../../../util/notationToId';
import { GameStateManager } from '../../GameManager/GameStateManager';

/** East 2/0 in replay 948ce301-aa6e-42d1-935a-c02dc18ab715, with dealer-first engine seats. */
function reportedRound() {
  const state = makeNewState([-1, -2, -3, 1], rulesets.get('Tenhou')!);
  state.currentRound = 1;
  state.roundState.hands[-1] = [59, 83, 8, 30, 54, 86, 7, 61, 24, 14, 62, 60, 89];
  state.roundState.deadWall = [81, 94, 106, 132, 109, 51, 31, 26, 21, 11, 133, 127, 33, 55];
  state.roundState.discards = { [-1]: [38, 124, 74, 97], 1: [20] };
  state.roundState.riichi[-1] = 4;
  state.roundState.ippatsuBroken[-1] = true; // The discarder called Pon on the riichi tile.
  state.roundState.currentMovePlayerIndex = 3;
  state.roundState.wall = [0, 1];
  return new RoundStateManager(state);
}

function ron(manager: RoundStateManager, players = [-1], chankan = false) {
  let result: Ron | undefined;
  manager.onAction((action) => {
    if (action.type === 'ronDeclared') result = action.outcome;
  });
  manager.declareRon(players, chankan);
  expect(result).toBeDefined();
  return result!;
}

it.each([false, true])(
  'counts the reported ura on Ron regardless of the discarder riichi flag (%s)',
  (discarderRiichi) => {
    const manager = reportedRound();
    if (discarderRiichi) manager.state.roundState.riichi[1] = 1;
    const win = ron(manager).wins[0];
    expect(win.han).toBe(4);
    expect(win.fu).toBe(30);
    expect(win.yaku).toEqual({
      [Yaku.Tanyao]: 1,
      [Yaku.Pinfu]: 1,
      [Yaku.Riichi]: 1,
      [Yaku.Uradora]: 1,
    });
    expect(win.points).toEqual([{ from: 1, to: -1, amount: 11600 }]);
  }
);

it('keeps ura hidden from wait previews and non-riichi wins even when the discarder declared riichi', () => {
  const manager = reportedRound();
  expect(manager.getIndicators()).toEqual([Tile.South]);
  expect(manager.getIndicators(true)).toEqual([Tile.South, Tile.P5]);
  expect(manager.getHandWaits(-1).find((wait) => wait.tileType === 5)?.han).toBe(3);
  delete manager.state.roundState.riichi[-1];
  manager.state.roundState.riichi[1] = 1;
  const win = ron(manager).wins[0];
  expect(win.han).toBe(2);
  expect(win.yaku[Yaku.Dora]).toBeUndefined();
  expect(win.yaku[Yaku.Uradora]).toBeUndefined();
});

it('reports ura separately from visible dora when both indicators point to the same tile', () => {
  const manager = reportedRound();
  manager.state.roundState.deadWall[4] = 50; // Both 4p indicators make the hand's 5p a bonus.
  const win = ron(manager).wins[0];
  expect(win.han).toBe(5);
  expect(win.yaku[Yaku.Dora]).toBe(1);
  expect(win.yaku[Yaku.Uradora]).toBe(1);
  expect(win.points[0].amount).toBe(12000);
});

it('counts every opened kan-ura indicator, including repeated indicators', () => {
  const manager = reportedRound();
  manager.state.roundState.kanCount = 2;
  manager.state.roundState.deadWall = [0, 1, 109, 48, 110, 49, 111, 50, 5, 6, 7, 9];
  const win = ron(manager).wins[0];
  expect(win.han).toBe(6);
  expect(win.yaku[Yaku.Uradora]).toBe(3);
  expect(win.yaku[Yaku.Dora]).toBeUndefined();
  expect(win.points[0].amount).toBe(18000);
});

it('counts and labels ura on Tsumo without changing its total scoring', () => {
  const manager = reportedRound();
  manager.state.roundState.hands[-1].push(20);
  manager.state.roundState.currentMovePlayerIndex = 0;
  let result: Tsumo | undefined;
  manager.onAction((action) => {
    if (action.type === 'tsumoDeclared') result = action.outcome;
  });
  manager.declareTsumo();
  expect(result!.han).toBe(5);
  expect(result!.fu).toBe(20);
  expect(result!.yaku[Yaku.Uradora]).toBe(1);
  expect(result!.yaku[Yaku.Dora]).toBeUndefined();
  expect(result!.points).toEqual([-2, -3, 1].map((from) => ({ from, to: -1, amount: 4000 })));
});

it('counts ura for a riichi winner on Chankan', () => {
  const manager = reportedRound();
  manager.state.roundState.tileToRob = 20;
  const win = ron(manager, [-1], true).wins[0];
  expect(win.han).toBe(5);
  expect(win.yaku[Yaku.Chankan]).toBe(1);
  expect(win.yaku[Yaku.Uradora]).toBe(1);
});

it('applies ura eligibility individually to simultaneous Ron winners', () => {
  const manager = reportedRound();
  manager.state.roundState.hands[-2] = notationToId('23478m345p66789s').map((id) =>
    [8, 24].includes(id) ? id + 1 : id
  );
  manager.state.roundState.discards[-2] = [100];
  const wins = ron(manager, [-1, -2]).wins;
  expect(wins.find((win) => win.winnerId === -1)?.yaku[Yaku.Uradora]).toBe(1);
  const other = wins.find((win) => win.winnerId === -2)!;
  expect(other.han).toBe(1);
  expect(other.yaku[Yaku.Uradora]).toBeUndefined();
});

it('does not attach ura bonuses to yakuman hands', () => {
  const manager = reportedRound();
  manager.state.roundState.hands[-1] = notationToId('111m555666777z5p');
  manager.state.roundState.discards[1] = [53];
  const win = ron(manager).wins[0];
  expect(win.yaku[Yaku.Daisangen]).toBeDefined();
  expect(win.yaku[Yaku.Uradora]).toBeUndefined();
  expect(win.yaku[Yaku.Dora]).toBeUndefined();
});

it('counts ura on the Ron winning tile itself', () => {
  const manager = reportedRound();
  manager.state.roundState.deadWall[5] = 18; // 5m indicator makes the winning 6m ura.
  const win = ron(manager).wins[0];
  expect(win.han).toBe(4);
  expect(win.yaku[Yaku.Uradora]).toBe(1);
  expect(win.yaku[Yaku.Dora]).toBeUndefined();
});

it('counts four ura in a concealed Kan while retaining its red-five bonus', () => {
  const manager = reportedRound();
  manager.state.roundState.hands[-1] = notationToId('23478m345s66z');
  manager.state.roundState.melds[-1] = [{ type: 'ankan', tileIds: [52, 53, 54, 55] }];
  manager.state.roundState.kanCount = 1;
  manager.state.roundState.deadWall = [0, 1, 2, 109, 51, 112, 120, 3, 4, 5, 6, 9, 10];
  const win = ron(manager).wins[0];
  expect(win.han).toBe(6);
  expect(win.yaku[Yaku.Uradora]).toBe(4);
  expect(win.yaku[Yaku.Akadora]).toBe(1);
  expect(win.yaku[Yaku.Dora]).toBeUndefined();
});

it('settles the reported Ron with the corrected payment and publishes ura to all players', () => {
  const manager = reportedRound();
  const results: ActionEgressEndOfRoundConfirmation[] = [];
  const game = new GameStateManager(
    'ura-regression',
    {
      ...manager.state,
      players: [1, -1, -2, -3],
      scores: { 1: 25000, [-1]: 19800, [-2]: 30200, [-3]: 25000 },
    },
    (_player, _match, action) => {
      if (action.type === 'egress_endOfRoundConfirmation') results.push(action);
    }
  );
  game.roundState = manager;
  manager.onAction((action) => game._processRoundAction(action));
  manager.declareRon([-1]);
  expect(results).toHaveLength(4);
  for (const result of results) {
    expect(result.status.type).toBe('ron');
    if (result.status.type !== 'ron') throw new Error('Expected Ron settlement');
    expect(result.status.wins[0]).toMatchObject({ han: 4, fu: 30, yaku: { [Yaku.Uradora]: 1 } });
    expect(result.settlement.scores[1]).toEqual({ before: 25000, change: -11600, after: 13400 });
    expect(result.settlement.scores[-1]).toEqual({ before: 19800, change: 11600, after: 31400 });
    expect(result.deadWall).toEqual({ dora: [109], ura: [51] });
  }
});
