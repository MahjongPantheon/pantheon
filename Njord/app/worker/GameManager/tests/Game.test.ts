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

describe('Game state manager', () => {
  it('should initialize new game', () => {
    // profileStart('initNewGame');
    const state = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
    const { manager } = GameWorkerMock.constructWithState(state);
    expect(manager.state.scores).toEqual({ 1: 25000, 2: 25000, 3: 25000, 4: 25000 });
    expect(manager.state.currentRound).toEqual(0);
    expect(manager.state.honbaCount).toEqual(0);
    // profileEnd('initNewGame');
  });

  it('should start first round in new game', () => {
    // profileStart('startFirstRound');
    const state = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
    const { manager, mock: actionManager } = GameWorkerMock.constructWithState(state);
    manager._stopBeforeOccurrence['tileDiscarded'] = 1;
    manager.sendPlayersData = vi.fn();
    manager.sendDeadWallData = vi.fn();
    manager.sendHandData = vi.fn();
    actionManager.mock.expectPlayerReactionTileTaken = [
      {
        type: 'discardTile',
        player: 1,
        tile: manager.roundState?.getHand(1).at(-1)!,
      },
    ];
    manager.nextRound();
    expect(manager.roundState).toBeDefined();
    expect(manager.sendPlayersData).toHaveBeenCalledWith([1, 2, 3, 4]);
    expect(manager.sendDeadWallData).toHaveBeenCalledWith(manager.roundState?.getIndicatorTiles());
    expect(manager.sendHandData).toHaveBeenCalledTimes(4);
    expect(manager.sendHandData).toHaveBeenNthCalledWith(1, 1, manager.roundState?.getHand(1));
    expect(manager.sendHandData).toHaveBeenNthCalledWith(2, 2, manager.roundState?.getHand(2));
    expect(manager.sendHandData).toHaveBeenNthCalledWith(3, 3, manager.roundState?.getHand(3));
    expect(manager.sendHandData).toHaveBeenNthCalledWith(4, 4, manager.roundState?.getHand(4));
    // profileEnd('startFirstRound');
  });

  it('should properly discard tiles for every player', () => {
    // profileStart('discardTiles');
    const state = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
    const { manager, mock: actionManager } = GameWorkerMock.constructWithState(state);
    manager._stopBeforeOccurrence['tileTaken'] = 4;

    const rsmanager = new RoundStateManager(state);
    rsmanager.setupWall();
    rsmanager.setupHands();
    stabilizeWalls(rsmanager.state.roundState.wall, rsmanager.state.roundState.deadWall);
    rsmanager.state.roundState.wall[0] = notationToId('4p')[0]; // tile for player 2
    rsmanager.state.roundState.wall[1] = notationToId('3m')[0]; // tile for player 3
    rsmanager.state.roundState.wall[2] = notationToId('1s')[0]; // tile for player 4
    const [tile1, tile2, tile3] = rsmanager.state.roundState.wall;
    // mock hands
    rsmanager.state.roundState.hands = {
      1: notationToId('123s234p444m12223z'),
      2: notationToId('236s2222p444m111z'),
      3: notationToId('458s222s6789m777z'),
      4: notationToId('289s11345p45m111z'),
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
    ];
    manager.nextRound(rsmanager);
    expect(manager.state.roundState.hands[1]).toHaveLength(14); // everybody discarded one tile and dealer already took one next
    expect(manager.state.roundState.hands[2]).toHaveLength(13);
    expect(manager.state.roundState.hands[3]).toHaveLength(13);
    expect(manager.state.roundState.hands[4]).toHaveLength(13);
    expect(manager.state.roundState.discards[1]).toHaveLength(1);
    expect(manager.state.roundState.discards[2]).toHaveLength(1);
    expect(manager.state.roundState.discards[3]).toHaveLength(1);
    expect(manager.state.roundState.discards[4]).toHaveLength(1);
    // profileEnd('discardTiles');
  });

  it('should properly discard tile after meld is taken', () => {
    const state = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
    const { manager, mock: actionManager } = GameWorkerMock.constructWithState(state);
    manager._stopBeforeOccurrence['tileDiscarded'] = 5;

    const rsmanager = new RoundStateManager(state);
    rsmanager.setupWall();
    rsmanager.setupHands();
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
      { type: 'discardTile', player: 2, tile: rsmanager.state.roundState.hands[2][0] },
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
    expect(manager.state.roundState.hands[1]).not.toContain(notationToId('4s')[0]);
    expect(manager.state.roundState.melds[1]).toHaveLength(1);
    expect(manager.state.roundState.hands[2]).toHaveLength(13);
    expect(manager.state.roundState.hands[3]).toHaveLength(13);
    expect(manager.state.roundState.hands[4]).toHaveLength(13);
  });

  it('should properly count honba, scores and riichi after draw, dealer tenpai', () => {
    const state = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
    const { manager, mock: actionManager } = GameWorkerMock.constructWithState(state);
    manager._stopBeforeOccurrence['nextRound'] = 2;

    const rsmanager = new RoundStateManager(state);
    rsmanager.setupWall();
    rsmanager.setupHands();
    stabilizeWalls(rsmanager.state.roundState.wall, rsmanager.state.roundState.deadWall);
    rsmanager.state.roundState.wall = notationToId('55667744z'); // short wall for quicker draw
    // mock hands
    rsmanager.state.roundState.hands = {
      1: notationToId('123s234p444m2223z3p'), // tenpai
      2: notationToId('236s2222p444m111z'), // noten
      3: notationToId('456s222s6789m777p'), // tenpai
      4: notationToId('289s11345p45m111z'), // noten
    };
    rsmanager.state.roundState.currentMovePlayerIndex = 0;
    actionManager.mock.expectPlayersReactionTileDiscarded = Array(9)
      .fill(0)
      .map((_) => ({
        type: 'pass',
      }));
    actionManager.mock.expectPlayerReactionTileTaken = [
      { type: 'discardTile', player: 1, tile: rsmanager.state.roundState.hands[1].at(-1)! },
      { type: 'discardTile', player: 2, tile: rsmanager.state.roundState.wall[0] },
      { type: 'discardTile', player: 3, tile: rsmanager.state.roundState.wall[1] },
      { type: 'discardTile', player: 4, tile: rsmanager.state.roundState.wall[2] },
      { type: 'discardTile', player: 1, tile: rsmanager.state.roundState.wall[3], riichi: true },
      { type: 'discardTile', player: 2, tile: rsmanager.state.roundState.wall[4] },
      { type: 'discardTile', player: 3, tile: rsmanager.state.roundState.wall[5] },
      { type: 'discardTile', player: 4, tile: rsmanager.state.roundState.wall[6] },
      { type: 'discardTile', player: 4, tile: rsmanager.state.roundState.wall[7] },
    ];
    manager.nextRound(rsmanager);
    expect(manager.state.scores[1]).toEqual(25500);
    expect(manager.state.scores[2]).toEqual(23500);
    expect(manager.state.scores[3]).toEqual(26500);
    expect(manager.state.scores[4]).toEqual(23500);
    expect(manager.state.riichiCount).toEqual(1);
    expect(manager.state.honbaCount).toEqual(1);
    expect(manager.state.currentRound).toEqual(0);
  });

  it('should properly count honba, scores and riichi after draw, dealer noten', () => {
    const state = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
    const { manager, mock: actionManager } = GameWorkerMock.constructWithState(state);
    manager._stopBeforeOccurrence['nextRound'] = 2;

    const rsmanager = new RoundStateManager(state);
    rsmanager.setupWall();
    rsmanager.setupHands();
    stabilizeWalls(rsmanager.state.roundState.wall, rsmanager.state.roundState.deadWall);
    rsmanager.state.roundState.wall = notationToId('55667744z'); // short wall for quicker draw
    // mock hands
    rsmanager.state.roundState.hands = {
      1: notationToId('123s234p444m2583m3p'), // noten
      2: notationToId('234s2223p444m111z'), // tenpai
      3: notationToId('456s258s6789m777p'), // noten
      4: notationToId('789s11345p45m111z'), // tenpai
    };
    rsmanager.state.roundState.currentMovePlayerIndex = 0;
    actionManager.mock.expectPlayersReactionTileDiscarded = Array(9)
      .fill(0)
      .map((_) => ({
        type: 'pass',
      }));
    actionManager.mock.expectPlayerReactionTileTaken = [
      { type: 'discardTile', player: 1, tile: rsmanager.state.roundState.hands[1].at(-1)! },
      { type: 'discardTile', player: 2, tile: rsmanager.state.roundState.wall[0], riichi: true },
      { type: 'discardTile', player: 3, tile: rsmanager.state.roundState.wall[1] },
      { type: 'discardTile', player: 4, tile: rsmanager.state.roundState.wall[2] },
      { type: 'discardTile', player: 1, tile: rsmanager.state.roundState.wall[3] },
      { type: 'discardTile', player: 2, tile: rsmanager.state.roundState.wall[4] },
      { type: 'discardTile', player: 3, tile: rsmanager.state.roundState.wall[5] },
      { type: 'discardTile', player: 4, tile: rsmanager.state.roundState.wall[6] },
      { type: 'discardTile', player: 1, tile: rsmanager.state.roundState.wall[7] },
    ];
    manager.nextRound(rsmanager);
    expect(manager.state.scores[1]).toEqual(23500);
    expect(manager.state.scores[2]).toEqual(25500);
    expect(manager.state.scores[3]).toEqual(23500);
    expect(manager.state.scores[4]).toEqual(26500);
    expect(manager.state.riichiCount).toEqual(1);
    expect(manager.state.honbaCount).toEqual(1);
    expect(manager.state.currentRound).toEqual(1);
  });

  it('should properly count honba and riichi after abortive draw', () => {
    const state = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
    const { manager, mock: actionManager } = GameWorkerMock.constructWithState(state);
    manager._stopBeforeOccurrence['nextRound'] = 2;

    const rsmanager = new RoundStateManager(state);
    rsmanager.setupWall();
    rsmanager.setupHands();
    stabilizeWalls(rsmanager.state.roundState.wall, rsmanager.state.roundState.deadWall);
    rsmanager.state.roundState.wall = notationToId('4447766z'); // short wall for quicker draw
    // mock hands
    rsmanager.state.roundState.hands = {
      1: notationToId('123s234p444m2583m4z'), // noten
      2: notationToId('234s2223p444m111z'), // tenpai
      3: notationToId('456s258s6789m777p'), // noten
      4: notationToId('789s11345p45m111z'), // tenpai
    };
    rsmanager.state.roundState.currentMovePlayerIndex = 0;
    // Include the fourth discard's pass, without replaying a stale pass after settlement.
    actionManager.mock.expectPlayersReactionTileDiscarded = Array(4)
      .fill(0)
      .map((_) => ({
        type: 'pass',
      }));
    actionManager.mock.expectPlayerReactionTileTaken = [
      { type: 'discardTile', player: 1, tile: rsmanager.state.roundState.hands[1].at(-1)! },
      { type: 'discardTile', player: 2, tile: rsmanager.state.roundState.wall[0], riichi: true },
      { type: 'discardTile', player: 3, tile: rsmanager.state.roundState.wall[1] },
      { type: 'discardTile', player: 4, tile: rsmanager.state.roundState.wall[2] },
    ];
    manager.nextRound(rsmanager);
    expect(manager.state.scores[1]).toEqual(25000);
    expect(manager.state.scores[2]).toEqual(24000);
    expect(manager.state.scores[3]).toEqual(25000);
    expect(manager.state.scores[4]).toEqual(25000);
    expect(manager.state.riichiCount).toEqual(1);
    expect(manager.state.honbaCount).toEqual(1);
    expect(manager.state.currentRound).toEqual(0);
  });

  it('should properly count honba, scores and riichi after ron, dealer won', () => {
    const state = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
    const { manager, mock: actionManager } = GameWorkerMock.constructWithState(state);
    manager._stopBeforeOccurrence['nextRound'] = 2;
    const rsmanager = new RoundStateManager(state);
    rsmanager.setupWall();
    rsmanager.setupHands();
    // mock deadwall, discards and hands
    rsmanager.state.roundState.deadWall = notationToId('123z556677p567s56m');
    rsmanager.state.roundState.discards = {
      1: notationToId('123z'),
      2: notationToId('45p3s'),
      3: notationToId('854p'),
      4: notationToId('1s9p4m'),
    };
    rsmanager.state.roundState.riichi = {
      2: 2,
      1: 3,
    };
    rsmanager.state.roundState.hands = {
      1: notationToId('123s345p123m222m4p'), // riichi ippatsu, wait 4p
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
    expect(manager.state.scores[1]).toEqual(29900);
    expect(manager.state.scores[2]).toEqual(20100);
    expect(manager.state.currentRound).toEqual(0);
    expect(manager.state.riichiCount).toEqual(0);
    expect(manager.state.honbaCount).toEqual(1);
  });

  it('should properly count honba, scores and riichi after ron, non-dealer won', () => {
    const state = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
    const { manager, mock: actionManager } = GameWorkerMock.constructWithState(state);
    manager._stopBeforeOccurrence['nextRound'] = 2;
    const rsmanager = new RoundStateManager(state);
    rsmanager.setupWall();
    rsmanager.setupHands();
    // mock deadwall, discards and hands
    rsmanager.state.roundState.deadWall = notationToId('123z556677p567s56m');
    rsmanager.state.roundState.discards = {
      1: notationToId('123z'),
      2: notationToId('45p3s'),
      3: notationToId('854p'),
      4: notationToId('1s9p4m'),
    };
    rsmanager.state.roundState.riichi = {
      2: 3,
      1: 3,
    };
    rsmanager.state.roundState.hands = {
      1: notationToId('4p34s3334p444m111z'),
      2: notationToId('123s345p123m222m4p'), // riichi ippatsu, wait 4p
      3: notationToId('4p56s222p6789m777z1p'),
      4: notationToId('589s1135p445m112z'),
    };
    rsmanager.state.roundState.currentMovePlayerIndex = 2; // player 3 move

    actionManager.mock.expectPlayerReactionTileTaken = [
      { type: 'discardTile', player: 3, tile: rsmanager.state.roundState.hands[3][0] },
    ];

    actionManager.mock.expectPlayersReactionTileDiscarded = [{ type: 'declareRon', players: [2] }];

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
    expect(manager.state.scores[1]).toEqual(24000);
    expect(manager.state.scores[2]).toEqual(28600);
    expect(manager.state.scores[3]).toEqual(22400);
    expect(manager.state.currentRound).toEqual(1);
    expect(manager.state.riichiCount).toEqual(0);
    expect(manager.state.honbaCount).toEqual(0);
  });

  it('should properly count honba, scores and riichi after double ron, dealer won', () => {
    const state = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
    const { manager, mock: actionManager } = GameWorkerMock.constructWithState(state);
    manager._stopBeforeOccurrence['nextRound'] = 2;
    const rsmanager = new RoundStateManager(state);
    rsmanager.setupWall();
    rsmanager.setupHands();
    // mock deadwall, discards and hands
    rsmanager.state.roundState.deadWall = notationToId('123z556677p567s56m');
    rsmanager.state.roundState.discards = {
      1: notationToId('123z'),
      2: notationToId('45p3s'),
      3: notationToId('854p'),
      4: notationToId('1s9p4m'),
    };
    rsmanager.state.roundState.riichi = {
      2: 2,
      1: 3,
      3: 2,
    };
    rsmanager.state.roundState.hands = {
      1: notationToId('123s345p123m222m4p'), // riichi ippatsu, wait 4p
      2: notationToId('4p34s3334p444m1113z'),
      3: notationToId('456s222p6789m777z'),
      4: notationToId('23p234s234m11122z'), // sanshoku yakuhai, wait 4p
    };
    rsmanager.state.roundState.currentMovePlayerIndex = 1; // player 2 move

    actionManager.mock.expectPlayerReactionTileTaken = [
      { type: 'discardTile', player: 2, tile: rsmanager.state.roundState.hands[2][0] },
    ];

    actionManager.mock.expectPlayersReactionTileDiscarded = [
      { type: 'declareRon', players: [1, 4] },
    ];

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
    expect(manager.state.scores[1]).toEqual(28900);
    expect(manager.state.scores[2]).toEqual(14900);
    expect(manager.state.scores[3]).toEqual(24000);
    expect(manager.state.scores[4]).toEqual(32200);
    expect(manager.state.currentRound).toEqual(0);
    expect(manager.state.riichiCount).toEqual(0);
    expect(manager.state.honbaCount).toEqual(1);
  });

  it('should properly count honba, scores and riichi after double ron, non-dealer won', () => {
    const state = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
    const { manager, mock: actionManager } = GameWorkerMock.constructWithState(state);
    manager._stopBeforeOccurrence['nextRound'] = 2;
    const rsmanager = new RoundStateManager(state);
    rsmanager.setupWall();
    rsmanager.setupHands();
    // mock deadwall, discards and hands
    rsmanager.state.roundState.deadWall = notationToId('123z556677p567s56m');
    rsmanager.state.roundState.discards = {
      1: notationToId('123z'),
      2: notationToId('45p3s'),
      3: notationToId('854p'),
      4: notationToId('1s9p4m'),
    };
    rsmanager.state.roundState.riichi = {
      2: 2,
      4: 3,
    };
    rsmanager.state.roundState.hands = {
      1: notationToId('456s222p6789m777z'),
      2: notationToId('4p34s3334p444m1113z'),
      3: notationToId('23p234s234m11122z'), // sanshoku yakuhai, wait 4p
      4: notationToId('123s345p123m222m4p'), // riichi ippatsu, wait 4p
    };
    rsmanager.state.roundState.currentMovePlayerIndex = 1; // player 2 move

    actionManager.mock.expectPlayerReactionTileTaken = [
      { type: 'discardTile', player: 2, tile: rsmanager.state.roundState.hands[2][0] },
    ];

    actionManager.mock.expectPlayersReactionTileDiscarded = [
      { type: 'declareRon', players: [3, 4] },
    ];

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
    expect(manager.state.scores[1]).toEqual(25000);
    expect(manager.state.scores[2]).toEqual(16200);
    expect(manager.state.scores[3]).toEqual(31200);
    expect(manager.state.scores[4]).toEqual(27600);
    expect(manager.state.currentRound).toEqual(1);
    expect(manager.state.riichiCount).toEqual(0);
    expect(manager.state.honbaCount).toEqual(0);
  });

  it('should properly count honba, scores and riichi after tsumo, dealer won', () => {
    const state = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
    const { manager, mock: actionManager } = GameWorkerMock.constructWithState(state);
    manager._stopBeforeOccurrence['nextRound'] = 2;

    const rsmanager = new RoundStateManager(state);
    rsmanager.setupWall();
    rsmanager.setupHands();
    // mock deadwall, discards and hands
    rsmanager.state.roundState.deadWall = notationToId('123z556677p567s56m');
    rsmanager.state.roundState.wall[0] = notationToId('4p')[0] + 3; // mock winning tile
    rsmanager.state.roundState.discards = {
      1: notationToId('123z'),
      2: notationToId('45p3s'),
      3: notationToId('854p'),
      4: notationToId('1s9p4m'),
    };
    rsmanager.state.roundState.riichi = {
      2: 2,
    };
    rsmanager.state.roundState.hands = {
      1: notationToId('23p234s234m111s22z'), // tsumo sanshoku, wait 4p
      2: notationToId('4p34s3334p444m1113z'),
      3: notationToId('456s222p6789m777z'),
      4: notationToId('123s345p123m222m45p'),
    };

    rsmanager.state.roundState.currentMovePlayerIndex = 3;
    actionManager.mock.expectPlayerReactionTileTaken = [
      { type: 'discardTile', player: 4, tile: rsmanager.state.roundState.hands[4].at(-1)! },
      { type: 'declareTsumo', player: 1 },
    ];
    actionManager.mock.expectPlayersReactionTileDiscarded = [{ type: 'pass' }];
    manager.nextRound(rsmanager);

    expect(manager.state.scores[1]).toEqual(32000);
    expect(manager.state.scores[2]).toEqual(22000);
    expect(manager.state.scores[3]).toEqual(23000);
    expect(manager.state.scores[4]).toEqual(23000);
  });

  it('should properly count honba, scores and riichi after tsumo, non-dealer won', () => {
    const state = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
    const { manager, mock: actionManager } = GameWorkerMock.constructWithState(state);
    manager._stopBeforeOccurrence['nextRound'] = 2;

    const rsmanager = new RoundStateManager(state);
    rsmanager.setupWall();
    rsmanager.setupHands();
    // mock deadwall, discards and hands
    rsmanager.state.roundState.deadWall = notationToId('123z556677p567s56m');
    rsmanager.state.roundState.wall[0] = notationToId('4p')[0] + 3; // mock winning tile
    rsmanager.state.roundState.discards = {
      1: notationToId('123z'),
      2: notationToId('45p3s'),
      3: notationToId('854p'),
      4: notationToId('1s9p4m'),
    };
    rsmanager.state.roundState.riichi = {
      3: 2,
    };
    rsmanager.state.roundState.hands = {
      1: notationToId('4p34s3334p444m1113z'),
      2: notationToId('23p234s234m111s44z'), // tsumo sanshoku, wait 4p
      3: notationToId('456s222p6789m777z'),
      4: notationToId('123s345p123m222m4p'),
    };

    rsmanager.state.roundState.currentMovePlayerIndex = 0;
    actionManager.mock.expectPlayerReactionTileTaken = [
      { type: 'discardTile', player: 1, tile: rsmanager.state.roundState.hands[1].at(-1)! },
      { type: 'declareTsumo', player: 2 },
    ];
    actionManager.mock.expectPlayersReactionTileDiscarded = [{ type: 'pass' }];
    manager.nextRound(rsmanager);

    expect(manager.state.scores[1]).toEqual(23000);
    expect(manager.state.scores[2]).toEqual(30000);
    expect(manager.state.scores[3]).toEqual(23000);
    expect(manager.state.scores[4]).toEqual(24000);
  });

  it('should properly end the game after last round', () => {
    const state = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
    const { manager, mock: actionManager } = GameWorkerMock.constructWithState(state);
    manager.state.currentRound = 7; // 4th south

    const rsmanager = new RoundStateManager(state);
    rsmanager.setupWall();
    rsmanager.setupHands();
    // mock deadwall, discards and hands
    rsmanager.state.roundState.deadWall = notationToId('123z556677p567s56m');
    rsmanager.state.roundState.wall[0] = notationToId('4p')[0] + 3; // mock winning tile
    rsmanager.state.roundState.discards = {
      1: notationToId('123z'),
      2: notationToId('45p3s'),
      3: notationToId('854p'),
      4: notationToId('1s9p4m'),
    };
    rsmanager.state.roundState.riichi = {
      3: 2,
    };
    rsmanager.state.roundState.hands = {
      1: notationToId('4p34s3334p444m1113z'),
      2: notationToId('23p234s234m555z44z'), // tsumo yakuhai sanshoku, wait 4p
      3: notationToId('456s222p6789m777z'),
      4: notationToId('123s345p123m222m4p'),
    };

    rsmanager.state.roundState.currentMovePlayerIndex = 0;
    actionManager.mock.expectPlayerReactionTileTaken = [
      { type: 'discardTile', player: 1, tile: rsmanager.state.roundState.hands[1].at(-1)! },
      { type: 'declareTsumo', player: 2 },
    ];
    actionManager.mock.expectPlayersReactionTileDiscarded = [{ type: 'pass' }];

    const mocked = vi.fn();
    manager.onGameEnded(mocked);
    manager.nextRound(rsmanager);

    expect(mocked).toBeCalledWith([1, 2, 3, 4], { 1: 21100, 2: 33900, 3: 22000, 4: 23000 });
  });
});
