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

import { stabilizeWalls } from './util';
// import * as fs from 'fs';
// import * as v8Profiler from 'v8-profiler-next';
// v8Profiler.setGenerateType(1);

import { rulesets } from '../../../rulesets/Rulesets';
import { RoundStateManager } from '../../RoundStateManager/RoundStateManager';
import { notationToId } from '../../../util/notationToId';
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

describe('Game: after tile is discarded', () => {
  it('should properly declare chi', () => {
    const state = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
    const { manager, mock: actionManager } = GameWorkerMock.constructWithState(state);

    const rsmanager = new RoundStateManager(state);
    rsmanager.setupWall();
    rsmanager.setupHands();
    stabilizeWalls(rsmanager.state.roundState.wall, rsmanager.state.roundState.deadWall);
    // mock hands
    rsmanager.state.roundState.hands = {
      1: notationToId('2p124s123p444m222z4p'),
      2: notationToId('236s3334p444m111z'),
      3: notationToId('458s222p6789m777z'),
      4: notationToId('389s11345p45m111z'),
    };
    rsmanager.state.roundState.currentMovePlayerIndex = 0;
    actionManager.mock.expectPlayersReactionTileDiscarded = [
      { type: 'pass' },
      { type: 'pass' },
      { type: 'pass' },
      {
        type: 'declareMeld',
        player: 1,
        meld: {
          type: 'chi',
          takenId: notationToId('3s')[0],
          takenFrom: 4,
          tileIds: notationToId('12s'),
        },
      },
      { type: 'pass' },
      { type: 'pass' },
    ];

    actionManager.mock.expectPlayerReactionMeldDeclared = {
      type: 'discardTile',
      player: 1,
      tile: notationToId('4s')[0],
    };

    actionManager.mock.expectPlayerReactionTileTaken = [
      { type: 'discardTile', player: 1, tile: rsmanager.state.roundState.hands[1][0] },
      { type: 'discardTile', player: 2, tile: rsmanager.state.roundState.hands[2][0] },
      { type: 'discardTile', player: 3, tile: rsmanager.state.roundState.hands[3][0] },
      { type: 'discardTile', player: 4, tile: rsmanager.state.roundState.hands[4][0] },
      { type: 'discardTile', player: 2, tile: rsmanager.state.roundState.hands[2][1] },
    ];

    actionManager.mock.originalStatus = {
      canChi: [true, true, true, true],
      canKan: [false, false, false, false],
      canPon: [false, false, false, false],
      canRon: [false, false, false, false],
      discardedTile: notationToId('3s')[0],
      isFuriten: [false, false, false, false],
      isRiichi: false,
    };

    manager.nextRound(rsmanager);
    expect(manager.state.roundState.hands[1]).toHaveLength(10);
    expect(manager.state.roundState.melds[1]).toHaveLength(1);
    expect(manager.state.roundState.melds[1]).toEqual([
      {
        type: 'chi',
        takenId: notationToId('3s')[0],
        takenFrom: 4,
        tileIds: notationToId('123s'),
      },
    ]);
    expect(manager.state.roundState.hands[2]).toHaveLength(13);
    expect(manager.state.roundState.hands[3]).toHaveLength(14); // next tile taken automatically
    expect(manager.state.roundState.hands[4]).toHaveLength(13);
  });

  it('should not declare chi from toimen or shimocha', () => {
    const state = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
    const { manager, mock: actionManager } = GameWorkerMock.constructWithState(state);

    const rsmanager = new RoundStateManager(state);
    rsmanager.setupWall();
    rsmanager.setupHands();
    stabilizeWalls(rsmanager.state.roundState.wall, rsmanager.state.roundState.deadWall);
    // mock hands
    rsmanager.state.roundState.hands = {
      1: notationToId('25p12s123p444m222z4p'),
      2: notationToId('346s3334p444m111z'),
      3: notationToId('458s222p6789m777z'),
      4: notationToId('289s11345p45m111z'),
    };
    rsmanager.state.roundState.currentMovePlayerIndex = 0;
    actionManager.mock.expectPlayersReactionTileDiscarded = [
      { type: 'pass' },
      {
        type: 'declareMeld', // will be rewritten to pass as meld can't be taken
        player: 1,
        meld: {
          type: 'chi',
          takenId: notationToId('3s')[0],
          takenFrom: 2,
          tileIds: notationToId('12s'),
        },
      },
      { type: 'pass' },
      { type: 'pass' },
      { type: 'pass' },
    ];

    actionManager.mock.expectPlayerReactionTileTaken = [
      { type: 'discardTile', player: 1, tile: rsmanager.state.roundState.hands[1][0] },
      { type: 'discardTile', player: 2, tile: rsmanager.state.roundState.hands[2][0] },
      { type: 'discardTile', player: 3, tile: rsmanager.state.roundState.hands[3][0] },
      { type: 'discardTile', player: 4, tile: rsmanager.state.roundState.hands[4][0] },
      { type: 'discardTile', player: 1, tile: rsmanager.state.roundState.hands[1][1] },
    ];

    actionManager.mock.originalStatus = {
      canChi: [false, false, false, false],
      canKan: [false, false, false, false],
      canPon: [false, false, false, false],
      canRon: [false, false, false, false],
      discardedTile: notationToId('3s')[0],
      isFuriten: [false, false, false, false],
      isRiichi: false,
    };

    manager.nextRound(rsmanager);
    expect(manager.state.roundState.hands[1]).toHaveLength(13);
    expect(manager.state.roundState.melds[1]).toBeUndefined();
    expect(manager.state.roundState.hands[2]).toHaveLength(14); // next tile taken automatically
    expect(manager.state.roundState.hands[3]).toHaveLength(13);
    expect(manager.state.roundState.hands[4]).toHaveLength(13);
  });

  it('should properly declare pon', () => {
    const state = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
    const { manager, mock: actionManager } = GameWorkerMock.constructWithState(state);

    const rsmanager = new RoundStateManager(state);
    rsmanager.setupWall();
    rsmanager.setupHands();
    stabilizeWalls(rsmanager.state.roundState.wall, rsmanager.state.roundState.deadWall);
    // This scenario draws seven tiles. Stabilize the last two as well so a
    // random duplicate of a mocked discard cannot remove two physical tiles.
    rsmanager.state.roundState.wall.splice(5, 2, ...notationToId('77p'));
    // mock hands
    rsmanager.state.roundState.hands = {
      1: [
        ...notationToId('2p123p444m222z4s4p'),
        notationToId('2s')[0] + 2,
        notationToId('2s')[0] + 3,
      ],
      2: notationToId('326s3334p444m111z'),
      3: notationToId('458s222p6789m777z'),
      4: [...notationToId('89s11345p45m111z'), notationToId('2s')[0] + 1],
    };
    rsmanager.state.roundState.currentMovePlayerIndex = 0;
    actionManager.mock.expectPlayersReactionTileDiscarded = [
      { type: 'pass' },
      { type: 'pass' },
      { type: 'pass' },
      { type: 'pass' },
      { type: 'pass' },
      {
        type: 'declareMeld',
        player: 1,
        meld: {
          type: 'pon',
          takenId: notationToId('3s')[0],
          takenFrom: 2,
          tileIds: [notationToId('2s')[0] + 2, notationToId('2s')[0] + 3],
        },
      },
      { type: 'pass' },
    ];

    actionManager.mock.expectPlayerReactionMeldDeclared = {
      type: 'discardTile',
      player: 1,
      tile: notationToId('4s')[0],
    };

    actionManager.mock.expectPlayerReactionTileTaken = [
      { type: 'discardTile', player: 1, tile: rsmanager.state.roundState.hands[1][0] },
      { type: 'discardTile', player: 2, tile: rsmanager.state.roundState.hands[2][0] },
      { type: 'discardTile', player: 3, tile: rsmanager.state.roundState.hands[3][0] },
      { type: 'discardTile', player: 4, tile: rsmanager.state.roundState.hands[4][0] },
      { type: 'discardTile', player: 1, tile: rsmanager.state.roundState.hands[1][1] },
      { type: 'discardTile', player: 2, tile: rsmanager.state.roundState.hands[2][1] },
      { type: 'discardTile', player: 1, tile: rsmanager.state.roundState.hands[1][2] },
    ];

    actionManager.mock.originalStatus = {
      canChi: [false, false, false, false],
      canKan: [false, false, false, false],
      canPon: [true, true, true, true],
      canRon: [false, false, false, false],
      discardedTile: notationToId('3s')[0],
      isFuriten: [false, false, false, false],
      isRiichi: false,
    };

    manager.nextRound(rsmanager);
    expect(manager.state.roundState.hands[1]).toHaveLength(10);
    expect(manager.state.roundState.melds[1]).toHaveLength(1);
    expect(manager.state.roundState.melds[1]).toEqual([
      {
        type: 'pon',
        takenId: notationToId('2s')[0],
        takenFrom: 2,
        tileIds: [notationToId('2s')[0] + 2, notationToId('2s')[0] + 3, notationToId('2s')[0]],
      },
    ]);
    expect(manager.state.roundState.hands[2]).toHaveLength(14); // next tile taken automatically
    expect(manager.state.roundState.hands[3]).toHaveLength(13);
    expect(manager.state.roundState.hands[4]).toHaveLength(13);
  });

  it('should not declare pon if no tiles to declare', () => {
    const state = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
    const { manager, mock: actionManager } = GameWorkerMock.constructWithState(state);

    const rsmanager = new RoundStateManager(state);
    rsmanager.setupWall();
    rsmanager.setupHands();
    stabilizeWalls(rsmanager.state.roundState.wall, rsmanager.state.roundState.deadWall);
    // mock hands
    rsmanager.state.roundState.hands = {
      1: notationToId('2p124s123p444m222z4p'),
      2: notationToId('346s3334p444m111z'),
      3: notationToId('458s222p6789m777z'),
      4: notationToId('289s11345p45m111z'),
    };
    rsmanager.state.roundState.currentMovePlayerIndex = 0;
    actionManager.mock.expectPlayersReactionTileDiscarded = [
      { type: 'pass' },
      {
        type: 'declareMeld', // rewritten to pass as no tiles to declare
        player: 1,
        meld: {
          type: 'pon',
          takenId: notationToId('3s')[0],
          takenFrom: 2,
          tileIds: notationToId('33s'),
        },
      },
      { type: 'pass' },
      { type: 'pass' },
      { type: 'pass' },
      { type: 'pass' },
    ];

    actionManager.mock.expectPlayerReactionTileTaken = [
      { type: 'discardTile', player: 1, tile: rsmanager.state.roundState.hands[1][0] },
      { type: 'discardTile', player: 2, tile: rsmanager.state.roundState.hands[2][0] },
      { type: 'discardTile', player: 3, tile: rsmanager.state.roundState.hands[3][0] },
      { type: 'discardTile', player: 4, tile: rsmanager.state.roundState.hands[4][0] },
      { type: 'discardTile', player: 1, tile: rsmanager.state.roundState.hands[1][1] },
      { type: 'discardTile', player: 2, tile: rsmanager.state.roundState.hands[2][1] },
    ];

    actionManager.mock.originalStatus = {
      canChi: [false, false, false, false],
      canKan: [false, false, false, false],
      canPon: [false, false, false, false],
      canRon: [false, false, false, false],
      discardedTile: notationToId('3s')[0],
      isFuriten: [false, false, false, false],
      isRiichi: false,
    };

    manager.nextRound(rsmanager);
    expect(manager.state.roundState.hands[1]).toHaveLength(13);
    expect(manager.state.roundState.melds[1]).toBeUndefined();
    expect(manager.state.roundState.hands[2]).toHaveLength(13);
    expect(manager.state.roundState.hands[3]).toHaveLength(14);
    expect(manager.state.roundState.hands[4]).toHaveLength(13);
  });

  it('should properly declare daiminkan', () => {
    const state = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
    const { manager, mock: actionManager } = GameWorkerMock.constructWithState(state);

    const rsmanager = new RoundStateManager(state);
    rsmanager.setupWall();
    rsmanager.setupHands();
    stabilizeWalls(rsmanager.state.roundState.wall, rsmanager.state.roundState.deadWall);
    // The extra live-wall draw and kan replacement must not duplicate mocked
    // hand tiles, or discardTile would remove two copies of the same ID.
    rsmanager.state.roundState.wall.splice(5, 2, ...notationToId('77p'));
    rsmanager.state.roundState.deadWall[0] = notationToId('7p')[0] + 2;
    // mock hands
    rsmanager.state.roundState.hands = {
      1: [
        ...notationToId('2p123p44m222z4s4p'),
        notationToId('2s')[0] + 1,
        notationToId('2s')[0] + 2,
        notationToId('2s')[0] + 3,
      ],
      2: notationToId('326s3334p444m111z'),
      3: notationToId('458s222p6789m777z'),
      4: notationToId('89s11345p45m1112z'),
    };
    rsmanager.state.roundState.currentMovePlayerIndex = 0;
    actionManager.mock.expectPlayersReactionTileDiscarded = [
      { type: 'pass' },
      { type: 'pass' },
      { type: 'pass' },
      { type: 'pass' },
      { type: 'pass' },
      {
        type: 'declareMeld',
        player: 1,
        meld: {
          type: 'daiminkan',
          takenId: notationToId('3s')[0],
          takenFrom: 2,
          tileIds: [
            notationToId('2s')[0] + 2,
            notationToId('2s')[0] + 3,
            notationToId('2s')[0] + 1,
          ],
        },
      },
      { type: 'pass' },
    ];

    actionManager.mock.expectPlayerReactionMeldDeclared = {
      type: 'discardTile',
      player: 1,
      tile: notationToId('4s')[0],
    };

    actionManager.mock.expectPlayerReactionTileTaken = [
      { type: 'discardTile', player: 1, tile: rsmanager.state.roundState.hands[1][0] },
      { type: 'discardTile', player: 2, tile: rsmanager.state.roundState.hands[2][0] },
      { type: 'discardTile', player: 3, tile: rsmanager.state.roundState.hands[3][0] },
      { type: 'discardTile', player: 4, tile: rsmanager.state.roundState.hands[4][0] },
      { type: 'discardTile', player: 1, tile: rsmanager.state.roundState.hands[1][1] },
      { type: 'discardTile', player: 2, tile: rsmanager.state.roundState.hands[2][1] },
      { type: 'discardTile', player: 1, tile: rsmanager.state.roundState.hands[1][2] },
    ];

    actionManager.mock.originalStatus = {
      canChi: [false, false, false, false],
      canKan: [true, true, true, true],
      canPon: [false, false, false, false],
      canRon: [false, false, false, false],
      discardedTile: notationToId('3s')[0],
      isFuriten: [false, false, false, false],
      isRiichi: false,
    };

    manager.nextRound(rsmanager);
    expect(manager.state.roundState.hands[1]).toHaveLength(10);
    expect(manager.state.roundState.melds[1]).toHaveLength(1);
    expect(manager.state.roundState.melds[1]).toEqual([
      {
        type: 'daiminkan',
        takenId: notationToId('2s')[0],
        takenFrom: 2,
        tileIds: [
          notationToId('2s')[0] + 2,
          notationToId('2s')[0] + 3,
          notationToId('2s')[0] + 1,
          notationToId('2s')[0],
        ],
      },
    ]);
    expect(manager.state.roundState.hands[2]).toHaveLength(14); // next tile taken automatically
    expect(manager.state.roundState.hands[3]).toHaveLength(13);
    expect(manager.state.roundState.hands[4]).toHaveLength(13);
  });

  it('should not declare daiminkan if no tiles to declare', () => {
    const state = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
    const { manager, mock: actionManager } = GameWorkerMock.constructWithState(state);

    const rsmanager = new RoundStateManager(state);
    rsmanager.setupWall();
    rsmanager.setupHands();
    stabilizeWalls(rsmanager.state.roundState.wall, rsmanager.state.roundState.deadWall);
    // mock hands
    rsmanager.state.roundState.hands = {
      1: notationToId('2p124s123p444m222z4p'),
      2: notationToId('346s3334p444m111z'),
      3: notationToId('458s222p6789m777z'),
      4: notationToId('289s11345p45m111z'),
    };
    rsmanager.state.roundState.currentMovePlayerIndex = 0;
    actionManager.mock.expectPlayersReactionTileDiscarded = [
      { type: 'pass' },
      {
        type: 'declareMeld', // rewritten to pass as no tiles to declare
        player: 1,
        meld: {
          type: 'pon',
          takenId: notationToId('3s')[0],
          takenFrom: 2,
          tileIds: notationToId('333s'),
        },
      },
      { type: 'pass' },
      { type: 'pass' },
      { type: 'pass' },
    ];

    actionManager.mock.expectPlayerReactionTileTaken = [
      { type: 'discardTile', player: 1, tile: rsmanager.state.roundState.hands[1][0] },
      { type: 'discardTile', player: 2, tile: rsmanager.state.roundState.hands[2][0] },
      { type: 'discardTile', player: 3, tile: rsmanager.state.roundState.hands[3][0] },
      { type: 'discardTile', player: 4, tile: rsmanager.state.roundState.hands[4][0] },
      { type: 'discardTile', player: 1, tile: rsmanager.state.roundState.hands[2][1] },
    ];

    actionManager.mock.originalStatus = {
      canChi: [false, false, false, false],
      canKan: [false, false, false, false],
      canPon: [false, false, false, false],
      canRon: [false, false, false, false],
      discardedTile: notationToId('3s')[0],
      isFuriten: [false, false, false, false],
      isRiichi: false,
    };

    manager.nextRound(rsmanager);
    expect(manager.state.roundState.hands[1]).toHaveLength(13);
    expect(manager.state.roundState.melds[1]).toBeUndefined();
    expect(manager.state.roundState.hands[2]).toHaveLength(14);
    expect(manager.state.roundState.hands[3]).toHaveLength(13);
    expect(manager.state.roundState.hands[4]).toHaveLength(13);
  });

  it('should properly declare ron', () => {
    const state = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
    const { manager, mock: actionManager } = GameWorkerMock.constructWithState(state);
    manager._stopBeforeOccurrence['nextRound'] = 2;
    const rsmanager = new RoundStateManager(state);
    rsmanager.setupWall();
    rsmanager.setupHands();
    stabilizeWalls(rsmanager.state.roundState.wall, rsmanager.state.roundState.deadWall);
    // mock deadwall, discards and hands
    rsmanager.state.roundState.deadWall = notationToId('123z556677p567s56m');
    rsmanager.state.roundState.discards = {
      1: notationToId('123z'),
      2: notationToId('45p3s'),
      3: notationToId('854p'),
      4: notationToId('1s9p4m'),
    };
    rsmanager.state.roundState.hands = {
      1: notationToId('123s123p123m555z4p'), // sanshoku yakuhai, wait 4p
      2: notationToId('4p34s3334p444m1113z'),
      3: notationToId('456s222p6789m777z'),
      4: notationToId('589s1135p445m112z'),
    };
    rsmanager.state.roundState.currentMovePlayerIndex = 1; // player 2 move

    actionManager.mock.expectPlayerReactionTileTaken = [
      { type: 'discardTile', player: 2, tile: rsmanager.state.roundState.hands[2][0] },
    ];

    actionManager.mock.expectPlayersReactionTileDiscarded = [{ type: 'declareRon', players: [1] }];

    actionManager.mock.originalStatus = {
      canChi: [false, false, false, false],
      canKan: [false, false, false, false],
      canPon: [false, false, false, false],
      canRon: [true, true, true, true],
      discardedTile: notationToId('3s')[0],
      isFuriten: [false, false, false, false],
      isRiichi: false,
    };

    manager.nextRound(rsmanager);
    expect(manager.state.scores[1]).toEqual(32700);
    expect(manager.state.scores[2]).toEqual(17300);
  });
});
