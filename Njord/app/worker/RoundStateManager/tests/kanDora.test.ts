/* This file is part of Pantheon. SPDX-License-Identifier: GPL-3.0-or-later */
import { Yaku } from 'riichi-rs-node';
import { RoundStateManager } from '../RoundStateManager';
import { makeNewState, serializeState, deserializeState } from '../../CurrentState';
import { rulesets } from '../../../rulesets/Rulesets';
import { notationToId } from '../../../util/notationToId';

const deadWall = [108, 112, 116, 120, 3, 7, 11, 15, 19, 23, 27, 31, 35, 39];

function round(delayedKanDora = true) {
  const state = makeNewState([1, 2, 3, 4], { ...rulesets.get('Tenhou')!, delayedKanDora });
  state.roundState.deadWall = [...deadWall];
  state.roundState.wall = [40, 44, 48, 52, 56];
  state.roundState.hands = {
    1: [...notationToId('123456m789s'), 109, 127],
    2: [],
    3: [],
    4: [],
  };
  state.roundState.discards = { 1: [], 2: [], 3: [], 4: [] };
  state.roundState.melds[1] = [
    { type: 'pon', tileIds: [124, 125, 126], takenId: 124, takenFrom: 2 },
  ];
  return new RoundStateManager(state);
}

it('uses delayed kan-dora in both common-lobby Tenhou presets', () => {
  expect(rulesets.get('Tenhou')!.delayedKanDora).toBe(true);
  expect(rulesets.get('Tenhou Tonpuusen')!.delayedKanDora).toBe(true);
});

it.each([false, true])(
  'reveals an added-kan indicator at the configured time (delayed=%s)',
  (delayed) => {
    const manager = round(delayed);
    manager.declareShominkan(127);
    // The kan can still be robbed; the dead wall has not shifted and adds no dora.
    expect(manager.getIndicatorTiles()).toEqual([3]);
    expect(manager.getIndicatorTiles(true)).toEqual([7]);
    manager.takeReplacementTile();
    expect(manager.getIndicatorTiles()).toEqual(delayed ? [3] : [3, 11]);
    expect(manager.getIndicatorTiles(true)).toEqual(delayed ? [7] : [7, 15]);
    manager.discardTile(108);
    expect(manager.getIndicatorTiles()).toEqual([3, 11]);
    expect(manager.getIndicatorTiles(true)).toEqual([7, 15]);
  }
);

it.each([false, true])(
  'scores a replacement-draw win using only revealed bonuses (delayed=%s)',
  (delayed) => {
    const manager = round(delayed);
    manager.declareShominkan(127);
    manager.takeReplacementTile();
    let win: Tsumo | undefined;
    manager.onAction((action) => {
      if (action.type === 'tsumoDeclared') win = action.outcome;
    });
    manager.declareTsumo();
    expect(win).toBeDefined();
    expect(win!.yaku[Yaku.Rinshan]).toBe(1);
    expect(win!.yaku[Yaku.Dora]).toBe(delayed ? 1 : 2);
    expect(win!.han).toBe(delayed ? 3 : 4);
  }
);

it('delays an open-kan indicator until its discard', () => {
  const manager = round();
  manager.state.roundState.discards[1] = [127];
  manager.state.roundState.hands[2] = [124, 125, 126];
  manager.declareDaiminkan(2, [124, 125, 126]);
  expect(manager.getIndicatorTiles()).toEqual([3]);
  manager.takeReplacementTile();
  expect(manager.getIndicatorTiles()).toEqual([3]);
  manager.discardTile(108);
  expect(manager.getIndicatorTiles()).toEqual([3, 11]);
});

it('opens a closed-kan indicator before its replacement draw in either mode', () => {
  for (const delayed of [false, true]) {
    const manager = round(delayed);
    manager.state.roundState.hands[1] = [124, 125, 126, 127];
    manager.state.roundState.melds[1] = [];
    manager.declareAnkan([124, 125, 126, 127]);
    manager.takeReplacementTile();
    expect(manager.getIndicatorTiles()).toEqual([3, 11]);
  }
});

it.each(['ankan', 'shominkan'] as const)(
  'opens a prior pending indicator only after the next %s robbery window',
  (kind) => {
    const manager = round();
    manager.declareShominkan(127);
    manager.takeReplacementTile();
    manager.state.roundState.hands[1].push(132, 133, 134, 135);
    if (kind === 'ankan') manager.declareAnkan([132, 133, 134, 135]);
    else {
      manager.state.roundState.melds[1].push({
        type: 'pon',
        tileIds: [132, 133, 134],
        takenId: 132,
        takenFrom: 3,
      });
      manager.declareShominkan(135);
    }
    expect(manager.getIndicatorTiles()).toEqual([3]);
    expect(manager.getIndicatorTiles(true)).toEqual([7]);
    manager.takeReplacementTile();
    expect(manager.getIndicatorTiles()).toEqual(kind === 'ankan' ? [3, 11, 19] : [3, 11]);
    manager.discardTile(112);
    expect(manager.getIndicatorTiles()).toEqual([3, 11, 19]);
  }
);

it('retains the pending reveal and unshifted indicator positions across state serialization', () => {
  const manager = round();
  manager.declareShominkan(127);
  const restored = new RoundStateManager(deserializeState(serializeState(manager.state)));
  expect(restored.getIndicatorTiles()).toEqual([3]);
  restored.takeReplacementTile();
  const afterDraw = new RoundStateManager(deserializeState(serializeState(restored.state)));
  expect(afterDraw.getIndicatorTiles()).toEqual([3]);
  afterDraw.discardTile(108);
  expect(afterDraw.getIndicatorTiles()).toEqual([3, 11]);
});

it('does not count the robbed added-kan indicator or its ura in a riichi Chankan win', () => {
  const manager = round();
  manager.state.roundState.deadWall = [128, 132, 108, 112, 116, 120, 3, 7, 11, 15, 19, 23, 27, 31];
  manager.state.roundState.hands[1] = [51];
  manager.state.roundState.melds[1] = [
    { type: 'pon', tileIds: [48, 49, 50], takenId: 48, takenFrom: 3 },
  ];
  manager.state.roundState.hands[2] = notationToId('123m23p789s555z66s');
  manager.state.roundState.riichi[2] = 1;
  manager.state.roundState.ippatsuBroken[2] = true;
  manager.state.roundState.discards[2] = [135];
  manager.declareShominkan(51);
  let win: Ron | undefined;
  manager.onAction((action) => {
    if (action.type === 'ronDeclared') win = action.outcome;
  });
  manager.declareRon([2], true);
  expect(win).toBeDefined();
  expect(win!.wins[0].han).toBe(3);
  expect(win!.wins[0].yaku[Yaku.Chankan]).toBe(1);
  expect(win!.wins[0].yaku[Yaku.Dora]).toBeUndefined();
  expect(win!.wins[0].yaku[Yaku.Uradora]).toBeUndefined();
  expect(manager.getIndicatorTiles()).toEqual([116]);
});
