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

import { vi } from 'vitest';
// import * as fs from 'fs';
// import * as v8Profiler from 'v8-profiler-next';
// v8Profiler.setGenerateType(1);

import { rulesets } from '../../../rulesets/Rulesets';
import { RoundStateManager } from '../../RoundStateManager/RoundStateManager';
import { notationToId } from '../../../util/notationToId';
import { stabilizeWalls } from './util';
import { makeNewState } from '../../CurrentState';
import { GameWorkerMock } from '../../GameWorkerMock';

// // function profileStart(name: string) {
//   v8Profiler.startProfiling(name, true);
// }
//
// // function profileEnd(name: string) {
//   const profile = v8Profiler.stopProfiling(name);
//   profile.export(function (error, result: any) {
//     fs.writeFileSync(`${name}.cpuprofile`, result);
//     profile.delete();
//   });
// }

describe('Game manager: after tile is taken', () => {
  it('should properly declare kyushukyuhai', () => {
    // profileStart('kyushyukyuhai');
    const state = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
    const { manager, mock: actionManager } = GameWorkerMock.constructWithState(state);

    const rsmanager = new RoundStateManager(state);
    rsmanager.setupWall();
    rsmanager.setupHands();
    // mock hands
    rsmanager.state.roundState.hands = {
      1: notationToId('1s19p19m12345z44p5p5p'),
      2: notationToId('19p148m59s123456z'),
      3: notationToId('456s222p6789m777z'),
      4: notationToId('44p88m234s345m234m'), // tenpai closed tanyao, wait 4p
    };
    manager._stopBeforeOccurrence['nextRound'] = 2;
    manager.sendPlayersData = vi.fn();
    manager.sendDeadWallData = vi.fn();
    manager.sendHandData = vi.fn();
    actionManager.mock.expectPlayerReactionTileTaken = [
      {
        type: 'declareKyushukyuhai',
        player: 1,
      },
    ];
    manager.onEndRoundConfirm = vi.fn();
    manager.nextRound(rsmanager);
    expect(manager.onEndRoundConfirm).toHaveBeenCalled();
    // profileEnd('kyushyukyuhai');
  });

  it('should properly declare riichi', () => {
    // profileStart('riichi');
    const state = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
    const { manager, mock: actionManager } = GameWorkerMock.constructWithState(state);
    manager._stopBeforeOccurrence['tileTaken'] = 1;

    const rsmanager = new RoundStateManager(state);
    rsmanager.setupWall();
    rsmanager.setupHands();
    stabilizeWalls(rsmanager.state.roundState.wall, rsmanager.state.roundState.deadWall);
    // mock hands
    rsmanager.state.roundState.hands = {
      1: notationToId('123s333p444m222z41p'), // tenpai when 1p or 4p discarded
      2: notationToId('236s2222p444m111z'),
      3: notationToId('458s222s6789m777z'),
      4: notationToId('289s11345p45m111z'),
    };
    rsmanager.state.roundState.currentMovePlayerIndex = 0;
    actionManager.mock.expectPlayerReactionTileTaken = [
      {
        type: 'discardTile',
        player: 1,
        tile: rsmanager?.getHand(1).at(-1)!,
        riichi: true,
      },
    ];
    actionManager.mock.expectPlayersReactionTileDiscarded = [
      {
        type: 'pass',
      },
    ];
    manager.nextRound(rsmanager);
    expect(manager.state.roundState.hands[1]).toEqual(notationToId('123s333p444m222z4p'));
    // profileEnd('riichi');
  });

  it('should properly declare ankan on first move', () => {
    // profileStart('ankan1st');
    const state = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
    const { manager, mock: actionManager } = GameWorkerMock.constructWithState(state);
    manager._stopBeforeOccurrence['replacementTileTaken'] = 1;

    const rsmanager = new RoundStateManager(state);
    rsmanager.setupWall();
    rsmanager.setupHands();
    stabilizeWalls(rsmanager.state.roundState.wall, rsmanager.state.roundState.deadWall);
    // mock hands
    rsmanager.state.roundState.hands = {
      1: notationToId('123s33334p444m222z'), // ankan on 3p
      2: notationToId('236s2222p444m111z'),
      3: notationToId('458s222s6789m777z'),
      4: notationToId('289s11345p45m111z'),
    };
    rsmanager.state.roundState.currentMovePlayerIndex = 0;
    const nextRinshanpai = rsmanager.state.roundState.deadWall.at(0);
    actionManager.mock.expectPlayerReactionTileTaken = [
      {
        type: 'declareMeld',
        player: 1,
        meld: {
          type: 'ankan',
          tileIds: notationToId('3333p'),
        },
      },
    ];
    actionManager.mock.expectPlayersReactionAnkanDeclared = {
      type: 'pass',
    };
    actionManager.mock.expectPlayerReactionMeldDeclared = { type: 'pass' };
    manager.nextRound(rsmanager);
    expect(manager.state.roundState.melds[1]).toEqual([
      {
        type: 'ankan',
        tileIds: notationToId('3333p'),
      },
    ]);
    expect(manager.state.roundState.hands[1]).toContain(nextRinshanpai);
    // profileEnd('ankan1st');
  });

  it('should properly declare ankan when tile is taken', () => {
    // profileStart('ankannext');
    const state = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
    const { manager, mock: actionManager } = GameWorkerMock.constructWithState(state);
    manager._stopBeforeOccurrence['replacementTileTaken'] = 1;

    const rsmanager = new RoundStateManager(state);
    rsmanager.setupWall();
    rsmanager.setupHands();
    stabilizeWalls(rsmanager.state.roundState.wall, rsmanager.state.roundState.deadWall);
    const [tile1, tile2, tile3] = rsmanager.state.roundState.wall;
    rsmanager.state.roundState.wall[3] = notationToId('3p')[0] + 3; // set second tile in wall to be ankan tile
    // mock hands
    rsmanager.state.roundState.hands = {
      1: notationToId('123s3334p444m2224z'), // ankan on 3p
      2: notationToId('236s2222p444m111z'),
      3: notationToId('458s222s6789m777z'),
      4: notationToId('289s11345p45m111z'),
    };

    rsmanager.state.roundState.currentMovePlayerIndex = 0;
    const nextRinshanpai = rsmanager.state.roundState.deadWall.at(0);

    actionManager.mock.expectPlayersReactionTileDiscarded = [
      { type: 'pass' },
      { type: 'pass' },
      { type: 'pass' },
      { type: 'pass' },
    ];
    actionManager.mock.expectPlayerReactionTileTaken = [
      { type: 'discardTile', player: 1, tile: rsmanager.state.roundState.hands[1][0] },
      { type: 'discardTile', player: 2, tile: tile1 },
      { type: 'discardTile', player: 3, tile: tile2 },
      { type: 'discardTile', player: 4, tile: tile3 },
      {
        type: 'declareMeld',
        player: 1,
        meld: {
          type: 'ankan',
          tileIds: notationToId('3333p'),
        },
      },
    ];
    actionManager.mock.expectPlayersReactionAnkanDeclared = {
      type: 'pass',
    };
    actionManager.mock.expectPlayerReactionMeldDeclared = { type: 'pass' };
    manager.nextRound(rsmanager);
    expect(manager.state.roundState.melds[1]).toEqual([
      {
        type: 'ankan',
        tileIds: notationToId('3333p'),
      },
    ]);
    expect(manager.state.roundState.hands[1]).toContain(nextRinshanpai);
    // profileEnd('ankannext');
  });

  it('should properly declare shominkan', () => {
    // profileStart('shominkan');
    const state = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
    const { manager, mock: actionManager } = GameWorkerMock.constructWithState(state);
    manager._stopBeforeOccurrence['tileDiscarded'] = 5;

    const rsmanager = new RoundStateManager(state);
    rsmanager.setupWall();
    rsmanager.setupHands();
    stabilizeWalls(rsmanager.state.roundState.wall, rsmanager.state.roundState.deadWall);
    const [tile1, tile2, tile3] = rsmanager.state.roundState.wall;
    // mock hands
    rsmanager.state.roundState.hands = {
      1: [...notationToId('123s4p444m222z'), notationToId('3p')[0] + 3], // shominkan on 3p
      2: notationToId('236s2222p444m111z'),
      3: notationToId('458s222s6789m777z'),
      4: notationToId('289s11345p45m111z'),
    };
    rsmanager.state.roundState.melds = {
      1: [
        {
          type: 'pon',
          takenFrom: 2,
          takenId: notationToId('3p')[0] + 2,
          tileIds: notationToId('333p'),
        },
      ],
      2: [],
      3: [],
      4: [],
    };
    rsmanager.state.roundState.currentMovePlayerIndex = 0;
    // Keep the replacement draw distinct from both scripted discards.
    const nextRinshanpai = notationToId('8s')[0] + 3;
    rsmanager.state.roundState.deadWall[0] = nextRinshanpai;
    const [firstDiscard, secondDiscard] = rsmanager.state.roundState.hands[1];
    actionManager.mock.expectPlayersReactionTileDiscarded = [
      { type: 'pass' },
      { type: 'pass' },
      { type: 'pass' },
      { type: 'pass' },
      { type: 'pass' },
    ];
    actionManager.mock.expectPlayerReactionTileTaken = [
      { type: 'discardTile', player: 1, tile: firstDiscard },
      { type: 'discardTile', player: 2, tile: tile1 },
      { type: 'discardTile', player: 3, tile: tile2 },
      { type: 'discardTile', player: 4, tile: tile3 },
      {
        type: 'declareMeld',
        player: 1,
        meld: {
          type: 'shominkan',
          takenFrom: 2,
          takenId: notationToId('3p')[0] + 2,
          tileIds: notationToId('3333p'),
          upgradeTileId: notationToId('3p')[0] + 3,
        },
      },
      { type: 'discardTile', player: 1, tile: secondDiscard },
    ];
    actionManager.mock.expectPlayersReactionShominkanDeclared = {
      type: 'pass',
    };
    actionManager.mock.expectPlayerReactionMeldDeclared = { type: 'pass' };
    manager.nextRound(rsmanager);

    expect(manager.state.roundState.melds[1]).toEqual([
      {
        type: 'shominkan',
        takenFrom: 2,
        takenId: notationToId('3p')[0] + 2,
        tileIds: notationToId('3333p'),
        upgradeTileId: notationToId('3p')[0] + 3,
      },
    ]);
    expect(manager.state.roundState.hands[1]).toContain(nextRinshanpai);
    expect(manager.state.roundState.discards[1]).toEqual([firstDiscard, secondDiscard]);
    // profileEnd('shominkan');
  });

  it('should properly declare ron on chankan', () => {
    // profileStart('chankanron');
    const state = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
    const { manager, mock: actionManager } = GameWorkerMock.constructWithState(state);
    manager._stopBeforeOccurrence['nextRound'] = 2;

    const rsmanager = new RoundStateManager(state);
    rsmanager.setupWall();
    rsmanager.setupHands();
    stabilizeWalls(rsmanager.state.roundState.wall, rsmanager.state.roundState.deadWall);
    rsmanager.state.roundState.wall[0] = notationToId('4p')[0]; // tile for player 2
    rsmanager.state.roundState.wall[1] = notationToId('3m')[0]; // tile for player 3
    rsmanager.state.roundState.wall[2] = notationToId('1s')[0]; // tile for player 4
    const [tile1, tile2, tile3] = rsmanager.state.roundState.wall;
    for (const t in rsmanager.state.roundState.deadWall) {
      rsmanager.state.roundState.deadWall[t] = 0; // remove any possible dora
    }
    // mock hands
    rsmanager.state.roundState.hands = {
      1: [...notationToId('123s4p444m222z'), notationToId('3p')[0] + 3], // shominkan on 3p
      2: notationToId('236s2222p444m111z'),
      3: notationToId('456s222s12p99m777s'), // tenpai for 3p, chankan nomi, 40 fu
      4: notationToId('289s11345p45m111z'),
    };
    rsmanager.state.roundState.melds = {
      1: [
        {
          type: 'pon',
          takenFrom: 2,
          takenId: notationToId('3p')[0] + 2,
          tileIds: notationToId('333p'),
        },
      ],
      2: [],
      3: [],
      4: [],
    };
    rsmanager.state.roundState.currentMovePlayerIndex = 0;
    actionManager.mock.expectPlayersReactionTileDiscarded = [
      { type: 'pass' },
      { type: 'pass' },
      { type: 'pass' },
      { type: 'pass' },
    ];
    actionManager.mock.expectPlayerReactionTileTaken = [
      { type: 'discardTile', player: 1, tile: rsmanager.state.roundState.hands[1][0] },
      { type: 'discardTile', player: 2, tile: tile1 },
      { type: 'discardTile', player: 3, tile: tile2 },
      { type: 'discardTile', player: 4, tile: tile3 },
      {
        type: 'declareMeld',
        player: 1,
        meld: {
          type: 'shominkan',
          takenFrom: 2,
          takenId: notationToId('3p')[0] + 2,
          tileIds: notationToId('3333p'),
          upgradeTileId: notationToId('3p')[0] + 3,
        },
      },
    ];
    actionManager.mock.expectPlayersReactionShominkanDeclared = {
      type: 'declareRon',
      players: [3],
    };
    actionManager.mock.expectPlayerReactionMeldDeclared = { type: 'pass' };

    manager.nextRound(rsmanager);

    expect(manager.state.scores[1]).toEqual(23700);
    expect(manager.state.scores[3]).toEqual(26300);
    // profileEnd('chankanron');
  });

  it('should properly declare ron on chankan kokushi from ankan', () => {
    // profileStart('chankankokushi');
    const state = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
    const { manager, mock: actionManager } = GameWorkerMock.constructWithState(state);
    manager._stopBeforeOccurrence['nextRound'] = 2;

    const rsmanager = new RoundStateManager(state);
    rsmanager.setupWall();
    rsmanager.setupHands();
    stabilizeWalls(rsmanager.state.roundState.wall, rsmanager.state.roundState.deadWall);
    rsmanager.state.roundState.wall[0] = notationToId('4p')[0]; // tile for player 2
    rsmanager.state.roundState.wall[1] = notationToId('3m')[0]; // tile for player 3
    rsmanager.state.roundState.wall[2] = notationToId('3s')[0]; // tile for player 4
    const [tile1, tile2, tile3] = rsmanager.state.roundState.wall;
    for (const t in rsmanager.state.roundState.deadWall) {
      rsmanager.state.roundState.deadWall[t] = 0; // remove any possible dora
    }
    // mock hands
    rsmanager.state.roundState.hands = {
      1: notationToId('123s4p444m1111m234p'), // ron chankan on 1m ankan
      2: notationToId('236s1233p444m111z'),
      3: notationToId('9m19p19s11234567z'), // tenpai for 1m, chankan kokushi
      4: notationToId('289s11345p45m111z'),
    };
    rsmanager.state.roundState.melds = {
      1: [],
      2: [],
      3: [],
      4: [],
    };
    rsmanager.state.roundState.currentMovePlayerIndex = 0;
    actionManager.mock.expectPlayersReactionTileDiscarded = [
      { type: 'pass' },
      { type: 'pass' },
      { type: 'pass' },
      { type: 'pass' },
    ];
    actionManager.mock.expectPlayerReactionTileTaken = [
      { type: 'discardTile', player: 1, tile: rsmanager.state.roundState.hands[1][0] },
      { type: 'discardTile', player: 2, tile: tile1 },
      { type: 'discardTile', player: 3, tile: tile2 },
      { type: 'discardTile', player: 4, tile: tile3 },
      {
        type: 'declareMeld',
        player: 1,
        meld: {
          type: 'ankan',
          tileIds: notationToId('1111m'),
        },
      },
    ];
    actionManager.mock.expectPlayersReactionAnkanDeclared = {
      type: 'declareRon',
      players: [3],
    };

    manager.nextRound(rsmanager);

    expect(manager.state.scores[1]).toEqual(-7000);
    expect(manager.state.scores[3]).toEqual(57000);
    // profileEnd('chankankokushi');
  });

  it('should NOT declare ron on chankan from ankan without kokushi', () => {
    // profileStart('chankannotkokushi');
    const state = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
    const { manager, mock: actionManager } = GameWorkerMock.constructWithState(state);
    manager._stopBeforeOccurrence['tileTaken'] = 5;

    const rsmanager = new RoundStateManager(state);
    rsmanager.setupWall();
    rsmanager.setupHands();
    stabilizeWalls(rsmanager.state.roundState.wall, rsmanager.state.roundState.deadWall);
    rsmanager.state.roundState.wall[0] = notationToId('4p')[0]; // tile for player 2
    rsmanager.state.roundState.wall[1] = notationToId('7m')[0]; // tile for player 3
    rsmanager.state.roundState.wall[2] = notationToId('3s')[0]; // tile for player 4
    const [tile1, tile2, tile3] = rsmanager.state.roundState.wall;
    for (const t in rsmanager.state.roundState.deadWall) {
      rsmanager.state.roundState.deadWall[t] = 0; // remove any possible dora
    }
    // mock hands
    rsmanager.state.roundState.hands = {
      1: notationToId('123s4p444m1111m234p'), // 1m ankan
      2: notationToId('236s1233p444m111z'),
      3: notationToId('23m345s777p234p44z'), // tenpai for 1m, chankan but not kokushi
      4: notationToId('289s11345p45m111z'),
    };
    rsmanager.state.roundState.melds = {
      1: [],
      2: [],
      3: [],
      4: [],
    };
    rsmanager.state.roundState.currentMovePlayerIndex = 0;
    actionManager.mock.expectPlayersReactionTileDiscarded = [
      { type: 'pass' },
      { type: 'pass' },
      { type: 'pass' },
      { type: 'pass' },
      { type: 'pass' },
      { type: 'pass' },
    ];
    actionManager.mock.expectPlayerReactionTileTaken = [
      { type: 'discardTile', player: 1, tile: rsmanager.state.roundState.hands[1][0] },
      { type: 'discardTile', player: 2, tile: tile1 },
      { type: 'discardTile', player: 3, tile: tile2 },
      { type: 'discardTile', player: 4, tile: tile3 },
      {
        type: 'declareMeld',
        player: 1,
        meld: {
          type: 'ankan',
          tileIds: notationToId('1111m'),
        },
      },
      { type: 'discardTile', player: 1, tile: rsmanager.state.roundState.hands[2][0] },
      { type: 'discardTile', player: 2, tile: rsmanager.state.roundState.hands[3][0] },
    ];
    actionManager.mock.expectPlayersReactionAnkanDeclared = {
      type: 'declareRon',
      players: [3],
    };

    actionManager.mock.originalStatus = {
      meld: {
        type: 'ankan',
        tileIds: notationToId('1111m'),
      },
    };

    manager.nextRound(rsmanager);

    expect(manager.state.scores[1]).toEqual(25000);
    expect(manager.state.scores[3]).toEqual(25000);
    // profileEnd('chankannotkokushi');
  });

  it('should properly declare two consequential kans', () => {
    // profileStart('seqkans');
    const state = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
    const { manager, mock: actionManager } = GameWorkerMock.constructWithState(state);
    manager._stopBeforeOccurrence['tileDiscarded'] = 5;

    const rsmanager = new RoundStateManager(state);
    rsmanager.setupWall();
    rsmanager.setupHands();
    stabilizeWalls(rsmanager.state.roundState.wall, rsmanager.state.roundState.deadWall);
    const [tile1, tile2, tile3] = rsmanager.state.roundState.wall;
    rsmanager.state.roundState.deadWall[0] = notationToId('2z')[0] + 3; // set up next ankan
    rsmanager.state.roundState.deadWall[1] = notationToId('1z')[0] + 3; // set up stable rinshanpai
    const nextRinshanpai = rsmanager.state.roundState.deadWall[1];
    // mock hands
    rsmanager.state.roundState.hands = {
      1: [...notationToId('123s4p444m222z'), notationToId('3p')[0] + 3], // shominkan on 3p, ankan on 2z
      2: notationToId('236s2222p444m333z'),
      3: notationToId('458s222s6789m777z'),
      4: notationToId('289s11345p45m111z'),
    };
    rsmanager.state.roundState.melds = {
      1: [
        {
          type: 'pon',
          takenFrom: 2,
          takenId: notationToId('3p')[0] + 2,
          tileIds: notationToId('333p'),
        },
      ],
      2: [],
      3: [],
      4: [],
    };
    rsmanager.state.roundState.currentMovePlayerIndex = 0;
    const [firstDiscard, secondDiscard] = rsmanager.state.roundState.hands[1];
    actionManager.mock.expectPlayersReactionTileDiscarded = [
      { type: 'pass' },
      { type: 'pass' },
      { type: 'pass' },
      { type: 'pass' },
      { type: 'pass' },
      { type: 'pass' },
    ];
    actionManager.mock.expectPlayerReactionTileTaken = [
      { type: 'discardTile', player: 1, tile: firstDiscard },
      { type: 'discardTile', player: 2, tile: tile1 },
      { type: 'discardTile', player: 3, tile: tile2 },
      { type: 'discardTile', player: 4, tile: tile3 },
      {
        type: 'declareMeld',
        player: 1,
        meld: {
          type: 'shominkan',
          takenFrom: 2,
          takenId: notationToId('3p')[0] + 2,
          tileIds: notationToId('3333p'),
          upgradeTileId: notationToId('3p')[0] + 3,
        },
      },
      {
        type: 'declareMeld',
        player: 1,
        meld: {
          type: 'ankan',
          tileIds: notationToId('2222z'),
        },
      },
      { type: 'discardTile', player: 1, tile: secondDiscard },
      { type: 'discardTile', player: 2, tile: rsmanager.state.roundState.hands[2][0] },
    ];
    actionManager.mock.expectPlayersReactionShominkanDeclared = {
      type: 'pass',
    };
    actionManager.mock.expectPlayersReactionAnkanDeclared = {
      type: 'pass',
    };
    actionManager.mock.expectPlayerReactionMeldDeclared = { type: 'pass' };
    manager.nextRound(rsmanager);

    expect(manager.state.roundState.melds[1]).toEqual([
      {
        type: 'shominkan',
        takenFrom: 2,
        takenId: notationToId('3p')[0] + 2,
        tileIds: notationToId('3333p'),
        upgradeTileId: notationToId('3p')[0] + 3,
      },
      {
        type: 'ankan',
        tileIds: notationToId('2222z'),
      },
    ]);
    expect(manager.state.roundState.hands[1]).toContain(nextRinshanpai);
    expect(manager.state.roundState.hands[1]).toHaveLength(7);
    expect(manager.state.roundState.discards[1]).toEqual([firstDiscard, secondDiscard]);
    // profileEnd('seqkans');
  });

  it('should properly declare rinshan tsumo on replacement tile from dead wall', () => {
    // profileStart('rinshan');
    const state = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
    const { manager, mock: actionManager } = GameWorkerMock.constructWithState(state);
    manager._stopBeforeOccurrence['nextRound'] = 2;

    const rsmanager = new RoundStateManager(state);
    rsmanager.setupWall();
    rsmanager.setupHands();
    stabilizeWalls(rsmanager.state.roundState.wall, rsmanager.state.roundState.deadWall);
    const [tile1, tile2, tile3] = rsmanager.state.roundState.wall;
    rsmanager.state.roundState.deadWall[0] = notationToId('2z')[0] + 3; // set up next ankan
    rsmanager.state.roundState.deadWall[1] = notationToId('4p')[0] + 3; // set up rinshanpai
    rsmanager.state.roundState.wall[3] = notationToId('4p')[0]; // set up first taken tile for player 1 to match second rinshan
    // mock hands
    rsmanager.state.roundState.hands = {
      1: [...notationToId('1p123s444m222z'), notationToId('3p')[0] + 3], // shominkan on 3p, ankan on 2z
      2: notationToId('236s2222p444m333z'),
      3: notationToId('458s222s6789m777z'),
      4: notationToId('289s11345p45m111z'),
    };
    rsmanager.state.roundState.melds = {
      1: [
        {
          type: 'pon',
          takenFrom: 2,
          takenId: notationToId('3p')[0] + 2,
          tileIds: notationToId('333p'),
        },
      ],
      2: [],
      3: [],
      4: [],
    };
    rsmanager.state.roundState.currentMovePlayerIndex = 0;
    actionManager.mock.expectPlayersReactionTileDiscarded = [
      { type: 'pass' },
      { type: 'pass' },
      { type: 'pass' },
      { type: 'pass' },
    ];
    actionManager.mock.expectPlayerReactionTileTaken = [
      { type: 'discardTile', player: 1, tile: rsmanager.state.roundState.hands[1][0] },
      { type: 'discardTile', player: 2, tile: tile1 },
      { type: 'discardTile', player: 3, tile: tile2 },
      { type: 'discardTile', player: 4, tile: tile3 },
      {
        type: 'declareMeld',
        player: 1,
        meld: {
          type: 'shominkan',
          takenFrom: 2,
          takenId: notationToId('3p')[0] + 2,
          tileIds: notationToId('3333p'),
          upgradeTileId: notationToId('3p')[0] + 3,
        },
      },
      {
        type: 'declareMeld',
        player: 1,
        meld: {
          type: 'ankan',
          tileIds: notationToId('2222z'),
        },
      },
      { type: 'declareTsumo', player: 1 },
    ];
    actionManager.mock.expectPlayersReactionShominkanDeclared = {
      type: 'pass',
    };
    actionManager.mock.expectPlayersReactionAnkanDeclared = {
      type: 'pass',
    };
    actionManager.mock.expectPlayerReactionMeldDeclared = { type: 'pass' };
    manager.nextRound(rsmanager);

    expect(manager.state.scores[1]).toEqual(28600); // tsumo rinshan nomi, 1han 70fu = 3600 (1200 each)
    expect(manager.state.scores[2]).toEqual(23800);
    expect(manager.state.scores[3]).toEqual(23800);
    expect(manager.state.scores[4]).toEqual(23800);
    // profileEnd('rinshan');
  });
});
