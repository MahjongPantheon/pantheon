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
import { RoundStateManager } from '../RoundStateManager';
import { notationToId } from '../../../util/notationToId';
import { rulesets } from '../../../rulesets/Rulesets';
import { Yaku as YakuRRS } from 'riichi-rs-node';
import { makeNewState } from '../../CurrentState';

describe('Ron declaration', () => {
  it('should properly declare ron on fully closed tenpai hand', () => {
    const state = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
    const manager = new RoundStateManager(state);
    manager.setupWall();
    manager.setupHands();
    const id4p = notationToId('4p')[0];
    // mock deadwall, discards and hands
    manager.state.roundState.deadWall = notationToId('123z556677p567s56m');
    manager.state.roundState.discards = {
      1: notationToId('123z'),
      2: notationToId('45p3s'),
      3: notationToId('854p'),
      4: notationToId('1s9p4m'),
    };
    manager.state.roundState.hands = {
      1: notationToId('123s123p123m555z4p'), // tenpai sanshoku yakuhai, wait 4p
      2: [...notationToId('234s333p444m111z'), id4p + 1],
      3: notationToId('456s222p6789m777z'),
      4: notationToId('589s1135p445m112z'),
    };
    manager.state.roundState.currentMovePlayerIndex = 1; // player 2
    manager.discardTile(id4p + 1);
    const actionMock = vi.fn();
    manager.onAction(actionMock);
    manager.declareRon([1]);

    expect(actionMock).toHaveBeenCalledWith({
      type: 'ronDeclared',
      moveIdx: expect.any(Number),
      outcome: {
        type: 'ron',
        loserId: 2,
        riichi: [],
        wins: [
          {
            winnerId: 1,
            yaku: { [YakuRRS.Sanshoku]: 2, [YakuRRS.Haku]: 1 },
            han: 3,
            fu: 40,
            points: [{ from: 2, to: 1, amount: 7700 }],
          },
        ],
        roundIndex: 0,
        honbaCount: 0,
      },
    });
  });

  it('should properly declare ron on partially open tenpai hand', () => {
    const state = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
    const manager = new RoundStateManager(state);
    manager.setupWall();
    manager.setupHands();
    const id4p = notationToId('4p')[0];
    // mock deadwall, discards and hands
    manager.state.roundState.deadWall = notationToId('123z556677p567s56m');
    manager.state.roundState.discards = {
      1: notationToId('123z'),
      2: notationToId('45p3s'),
      3: notationToId('854p'),
      4: notationToId('1s9p4m'),
    };
    manager.state.roundState.melds = {
      1: [
        {
          type: 'chi',
          tileIds: notationToId('123s'),
          takenId: notationToId('1s')[0],
          takenFrom: 1,
        },
      ],
    };
    manager.state.roundState.hands = {
      1: notationToId('123p123m555z4p'), // tenpai sanshoku yakuhai, wait 4p
      2: [...notationToId('234s333p444m111z'), id4p + 1],
      3: notationToId('456s222p6789m777z'),
      4: notationToId('589s1135p445m112z'),
    };
    manager.state.roundState.currentMovePlayerIndex = 1; // player 2
    manager.discardTile(id4p + 1);
    const actionMock = vi.fn();
    manager.onAction(actionMock);
    manager.declareRon([1]);

    expect(actionMock).toHaveBeenCalledWith({
      type: 'ronDeclared',
      moveIdx: expect.any(Number),
      outcome: {
        type: 'ron',
        loserId: 2,
        riichi: [],
        wins: [
          {
            winnerId: 1,
            yaku: { [YakuRRS.Sanshoku]: 1, [YakuRRS.Haku]: 1 },
            han: 2,
            fu: 30,
            points: [{ from: 2, to: 1, amount: 2900 }],
          },
        ],
        roundIndex: 0,
        honbaCount: 0,
      },
    });
  });

  it('should properly declare ron on partially open tenpai hand and dora', () => {
    const state = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
    const manager = new RoundStateManager(state);
    manager.setupWall();
    manager.setupHands();
    const id4p = notationToId('4p')[0];
    // mock deadwall, discards and hands
    manager.state.roundState.deadWall = notationToId('123z5p9m56677p567s5m');
    manager.state.roundState.discards = {
      1: notationToId('123z'),
      2: notationToId('45p3s'),
      3: notationToId('854p'),
      4: notationToId('1s9p4m'),
    };
    manager.state.roundState.melds = {
      1: [
        {
          type: 'chi',
          tileIds: notationToId('123s'),
          takenId: notationToId('1s')[0],
          takenFrom: 1,
        },
      ],
    };
    manager.state.roundState.hands = {
      1: notationToId('123p123m555z4p'), // tenpai sanshoku yakuhai, wait 4p
      2: [...notationToId('234s333p444m111z'), id4p + 1],
      3: notationToId('456s222p6789m777z'),
      4: notationToId('589s1135p445m112z'),
    };
    manager.state.roundState.currentMovePlayerIndex = 1; // player 2
    manager.discardTile(id4p + 1);
    const actionMock = vi.fn();
    manager.onAction(actionMock);
    manager.declareRon([1]);

    expect(actionMock).toHaveBeenCalledWith({
      type: 'ronDeclared',
      moveIdx: expect.any(Number),
      outcome: {
        type: 'ron',
        loserId: 2,
        riichi: [],
        wins: [
          {
            winnerId: 1,
            yaku: { [YakuRRS.Sanshoku]: 1, [YakuRRS.Haku]: 1, [YakuRRS.Dora]: 1 },
            han: 3,
            fu: 30,
            points: [{ from: 2, to: 1, amount: 5800 }],
          },
        ],
        roundIndex: 0,
        honbaCount: 0,
      },
    });
  });

  it('should properly declare ron on chankan', () => {
    const state = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
    const manager = new RoundStateManager(state);
    manager.setupWall();
    manager.setupHands();
    const id3p = notationToId('3p')[0];
    // mock deadwall, discards and hands
    // Chankan happens before the replacement draw shifts the dead wall.
    manager.state.roundState.deadWall = [135, ...notationToId('123z9m56677p567s5m5p').slice(0, 13)];
    manager.state.roundState.discards = {
      1: notationToId('123z'),
      2: notationToId('45p3s'),
      3: notationToId('854p'),
      4: notationToId('1s9p4m'),
    };
    manager.state.roundState.melds = {
      1: [
        {
          type: 'chi',
          tileIds: notationToId('123s'),
          takenId: notationToId('1s')[0],
          takenFrom: 1,
        },
      ],
      2: [
        {
          type: 'pon',
          tileIds: notationToId('333p'),
          takenId: notationToId('3p')[0],
          takenFrom: 3,
        },
      ],
    };
    manager.state.roundState.hands = {
      1: notationToId('123p123m4555p'), // tenpai sanshoku yakuhai, wait 1346p
      2: [...notationToId('234s444m111z'), id3p + 3],
      3: notationToId('456s222p6789m777z'),
      4: notationToId('589s1135p445m112z'),
    };
    manager.state.roundState.currentMovePlayerIndex = 1; // player 2
    manager.declareShominkan(id3p + 3);
    const actionMock = vi.fn();
    manager.onAction(actionMock);
    manager.declareRon([1], true);

    expect(actionMock).toHaveBeenCalledWith({
      type: 'ronDeclared',
      moveIdx: expect.any(Number),
      outcome: {
        type: 'ron',
        loserId: 2,
        riichi: [],
        wins: [
          {
            winnerId: 1,
            yaku: { [YakuRRS.Sanshoku]: 1, [YakuRRS.Chankan]: 1, [YakuRRS.Dora]: 1 },
            han: 3,
            fu: 30,
            points: [{ from: 2, to: 1, amount: 5800 }],
          },
        ],
        roundIndex: 0,
        honbaCount: 0,
      },
    });
  });

  it('should properly declare double ron on tenpai hand', () => {
    const state = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
    const manager = new RoundStateManager(state);
    manager.setupWall();
    manager.setupHands();
    const id4p = notationToId('4p')[0];
    // mock deadwall, discards and hands
    manager.state.roundState.deadWall = notationToId('123z556677p567s56m');
    manager.state.roundState.discards = {
      1: notationToId('123z'),
      2: notationToId('45p3s'),
      3: notationToId('854p'),
      4: notationToId('1s9p4m'),
    };
    manager.state.roundState.hands = {
      1: notationToId('123s123p123m555z4p'), // tenpai sanshoku yakuhai, wait 4p
      2: [...notationToId('234s333p444m111z'), id4p + 3],
      3: notationToId('456s222p6789m777z'),
      4: notationToId('44p88m234s345m234m'), // tenpai closed tanyao, wait 4p
    };
    manager.state.roundState.currentMovePlayerIndex = 1; // player 2
    manager.discardTile(id4p + 1);
    const actionMock = vi.fn();
    manager.onAction(actionMock);
    manager.declareRon([1, 4]);

    expect(actionMock).toHaveBeenCalledWith({
      type: 'ronDeclared',
      moveIdx: expect.any(Number),
      outcome: {
        type: 'ron',
        loserId: 2,
        riichi: [],
        wins: [
          {
            winnerId: 4,
            yaku: { [YakuRRS.Tanyao]: 1 },
            han: 1,
            fu: 40,
            points: [{ from: 2, to: 4, amount: 1300 }],
          },
          {
            winnerId: 1,
            yaku: { [YakuRRS.Sanshoku]: 2, [YakuRRS.Haku]: 1 },
            han: 3,
            fu: 40,
            points: [{ from: 2, to: 1, amount: 7700 }],
          },
        ],
        roundIndex: 0,
        honbaCount: 0,
      },
    });
  });

  it('should properly declare ron on tenpai hand with pao daisangen', () => {
    const state = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
    const manager = new RoundStateManager(state);
    manager.setupWall();
    manager.setupHands();
    const id7z = notationToId('7z')[0];
    // mock deadwall, melds, discards and hands
    manager.state.roundState.deadWall = notationToId('123z556677p567s56m');
    manager.state.roundState.melds = {
      1: [
        {
          type: 'pon',
          tileIds: notationToId('555z'),
          takenId: notationToId('5z')[0],
          takenFrom: 1,
        },
        {
          type: 'pon',
          tileIds: notationToId('666z'),
          takenId: notationToId('6z')[0],
          takenFrom: 3,
        },
      ],
    };
    manager.state.roundState.discards = {
      1: notationToId('123z'),
      2: notationToId('45p3s'),
      3: notationToId('854p'),
      4: notationToId('1s9p4m'),
    };
    manager.state.roundState.hands = {
      1: notationToId('23s555p77z'), // tenpai daisangen
      2: [...notationToId('123s333p444m111z'), id7z + 3],
      3: notationToId('456s222p6789m222z'),
      4: notationToId('44p88m234s345m234m'),
    };
    manager.state.roundState.currentMovePlayerIndex = 1; // player 2
    manager.discardTile(id7z + 3);
    manager.declarePon(1, notationToId('77z'));
    manager.discardTile(notationToId('2s')[0]);
    manager.state.roundState.currentMovePlayerIndex = 2; // skip moves order so player 4 takes next tile.
    // Note: takeNextTile advances _currentMovePlayerIndex internally!
    manager.takeNextTile();
    manager.discardTile(notationToId('3s')[0]);
    const actionMock = vi.fn();
    manager.onAction(actionMock);
    manager.declareRon([1]);

    expect(actionMock).toHaveBeenCalledWith({
      type: 'ronDeclared',
      moveIdx: expect.any(Number),
      outcome: {
        type: 'ron',
        loserId: 4,
        riichi: [],
        wins: [
          {
            winnerId: 1,
            yaku: { [YakuRRS.Daisangen]: 13 },
            han: 0,
            fu: 40,
            points: [
              { from: 4, to: 1, amount: 24000 },
              { from: 2, to: 1, amount: 24000 },
            ],
          },
        ],
        roundIndex: 0,
        honbaCount: 0,
      },
    });
  });

  it('should properly declare ron on tenpai hand with pao daisuushi', () => {
    const state = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
    const manager = new RoundStateManager(state);
    manager.setupWall();
    manager.setupHands();
    const id4z = notationToId('4z')[0];
    // mock deadwall, melds, discards and hands
    manager.state.roundState.deadWall = notationToId('123z556677p567s56m');
    manager.state.roundState.melds = {
      1: [
        {
          type: 'pon',
          tileIds: notationToId('111z'),
          takenId: notationToId('1z')[0],
          takenFrom: 1,
        },
        {
          type: 'pon',
          tileIds: notationToId('222z'),
          takenId: notationToId('2z')[0],
          takenFrom: 3,
        },
        {
          type: 'pon',
          tileIds: notationToId('333z'),
          takenId: notationToId('3z')[0],
          takenFrom: 3,
        },
      ],
    };
    manager.state.roundState.discards = {
      1: notationToId('123z'),
      2: notationToId('45p3s'),
      3: notationToId('854p'),
      4: notationToId('1s9p4m'),
    };
    manager.state.roundState.hands = {
      1: notationToId('23s44z'), // tenpai daisuushii
      2: [...notationToId('123s333p444m555z'), id4z + 3],
      3: notationToId('456s222p6789m777z'),
      4: notationToId('44p88m234s345m234m'), // tenpai closed tanyao, wait 4p
    };
    manager.state.roundState.currentMovePlayerIndex = 1; // player 2
    manager.discardTile(id4z + 3);
    manager.declarePon(1, notationToId('44z'));
    manager.discardTile(notationToId('2s')[0]);
    manager.state.roundState.currentMovePlayerIndex = 2; // skip moves order so player 4 takes next tile.
    // Note: takeNextTile advances _currentMovePlayerIndex internally!
    manager.takeNextTile();
    manager.discardTile(notationToId('3s')[0]);
    const actionMock = vi.fn();
    manager.onAction(actionMock);
    manager.declareRon([1]);

    expect(actionMock).toHaveBeenCalledWith({
      type: 'ronDeclared',
      moveIdx: expect.any(Number),
      outcome: {
        type: 'ron',
        loserId: 4,
        riichi: [],
        wins: [
          {
            winnerId: 1,
            yaku: { [YakuRRS.Daisuushi]: 26 },
            han: 0,
            fu: 40,
            points: [
              { from: 4, to: 1, amount: 48000 },
              { from: 2, to: 1, amount: 48000 },
            ],
          },
        ],
        roundIndex: 0,
        honbaCount: 0,
      },
    });
  });
});
