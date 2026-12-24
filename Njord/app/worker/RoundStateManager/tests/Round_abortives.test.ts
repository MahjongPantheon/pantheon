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
import { notationToId } from '../../../util/notationToId';
import { rulesets } from '../../../rulesets/Rulesets';
import { makeNewState } from '../../CurrentState';

describe('should check if abortive draw can be declared', () => {
  it('4 riichi', () => {
    const state = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
    const manager = new RoundStateManager(state);
    manager.setupWall();
    manager.setupHands();
    manager.state.roundState.riichi = { 1: 1, 2: 1, 3: 1, 4: 1 };
    expect(manager.checkCanDeclareAbortiveDraw()).toEqual('4 riichi');
  });

  it('4 winds', () => {
    const state = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
    const manager = new RoundStateManager(state);
    manager.setupWall();
    manager.setupHands();
    manager.state.roundState.discards = {
      1: [notationToId('2z')[0]],
      2: [notationToId('2z')[0] + 1],
      3: [notationToId('2z')[0] + 2],
      4: [notationToId('2z')[0] + 3],
    };
    expect(manager.checkCanDeclareAbortiveDraw()).toEqual('4 winds');
  });

  it('4 kans', () => {
    const state = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
    const manager = new RoundStateManager(state);
    manager.setupWall();
    manager.setupHands();
    // mock melds
    manager.state.roundState.melds = {
      1: [
        {
          type: 'ankan',
          tileIds: notationToId('1111z'),
        },
        {
          type: 'daiminkan',
          tileIds: notationToId('222z'),
          takenId: notationToId('2z')[0],
          takenFrom: 3,
        },
        {
          type: 'shominkan',
          tileIds: notationToId('333z'),
          takenId: notationToId('3z')[0],
          takenFrom: 3,
          upgradeTileId: notationToId('3z')[0] + 3,
        },
      ],
      2: [
        {
          type: 'ankan',
          tileIds: notationToId('5555z'),
        },
      ],
    };

    expect(manager.checkCanDeclareAbortiveDraw()).toEqual('4 kans');
  });

  it('4 kans at same player cannot be declared', () => {
    const state = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
    const manager = new RoundStateManager(state);
    manager.setupWall();
    manager.setupHands();
    // mock melds
    manager.state.roundState.melds = {
      1: [
        {
          type: 'ankan',
          tileIds: notationToId('1111z'),
        },
        {
          type: 'daiminkan',
          tileIds: notationToId('222z'),
          takenId: notationToId('2z')[0],
          takenFrom: 3,
        },
        {
          type: 'shominkan',
          tileIds: notationToId('333z'),
          takenId: notationToId('3z')[0],
          takenFrom: 3,
          upgradeTileId: notationToId('3z')[0] + 3,
        },
        {
          type: 'ankan',
          tileIds: notationToId('5555z'),
        },
      ],
    };

    expect(manager.checkCanDeclareAbortiveDraw()).toBeFalsy();
  });

  it('kyushukyuhai', () => {
    const state = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
    const manager = new RoundStateManager(state);
    manager.setupWall();
    manager.setupHands();
    // mock hands
    manager.state.roundState.hands = {
      1: notationToId('123s333p444m555z'),
      2: notationToId('19p148m59s123456z'),
      3: notationToId('456s222p6789m777z'),
      4: notationToId('44p88m234s345m234m'), // tenpai closed tanyao, wait 4p
    };
    manager.state.roundState.currentMovePlayerIndex = 1; // player 2
    expect(manager.checkPlayerCanDeclareKyuushukyuuhai()).toBeTruthy();
  });

  it('kyushukyuhai can not be declared if there are melds', () => {
    const state = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
    const manager = new RoundStateManager(state);
    manager.setupWall();
    manager.setupHands();
    // mock hands
    manager.state.roundState.hands = {
      1: notationToId('123s333p444m555z'),
      2: notationToId('19p148m59s123456z'),
      3: notationToId('456s222p6789m777z'),
      4: notationToId('44p88m234s345m234m'), // tenpai closed tanyao, wait 4p
    };
    manager.state.roundState.melds = {
      1: [
        {
          type: 'ankan',
          tileIds: notationToId('1111z'),
        },
      ],
    };
    manager.state.roundState.currentMovePlayerIndex = 1; // player 2
    expect(manager.checkPlayerCanDeclareKyuushukyuuhai()).toBeFalsy();
  });

  it('kyushukyuhai can not be declared if second discard has begun', () => {
    const state = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
    const manager = new RoundStateManager(state);
    manager.setupWall();
    manager.setupHands();
    // mock hands
    manager.state.roundState.hands = {
      1: notationToId('123s333p444m555z'),
      2: notationToId('129p148m59s123456z'),
      3: notationToId('456s222p6789m777z'),
      4: notationToId('44p88m234s345m234m'), // tenpai closed tanyao, wait 4p
    };
    manager.state.roundState.discards = {
      1: notationToId('14z'),
      2: notationToId('2z'),
      3: notationToId('3z'),
      4: notationToId('4z'),
    };
    manager.state.roundState.currentMovePlayerIndex = 1; // player 2
    expect(manager.checkPlayerCanDeclareKyuushukyuuhai()).toBeFalsy();
  });
});
