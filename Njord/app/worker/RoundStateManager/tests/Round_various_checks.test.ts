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
import { deserializeState, makeNewState, serializeState } from '../../CurrentState';

describe('Various checks', () => {
  it('should check if ankan can be declared', () => {
    const state = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
    const manager = new RoundStateManager(state);
    manager.setupWall();
    manager.setupHands();
    // mock hands
    manager.state.roundState.hands = {
      1: notationToId('124s133p444m222z14p'),
      2: notationToId('236s2222p444m111z'),
      3: notationToId('458s222s6789m777z'),
      4: notationToId('289s11345p45m111z'),
    };
    manager.state.roundState.currentMovePlayerIndex = 1;
    expect(manager.checkCanDeclareAnkan()).toEqual([notationToId('2222p')]);
  });

  it('should check if multiple ankan can be declared', () => {
    const state = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
    const manager = new RoundStateManager(state);
    manager.setupWall();
    manager.setupHands();
    // mock hands
    manager.state.roundState.hands = {
      1: notationToId('124s133p333m222z14p'),
      2: notationToId('236s2222p4444m11z'),
      3: notationToId('458s222s6789m777z'),
      4: notationToId('289s11345p56m111z'),
    };
    manager.state.roundState.currentMovePlayerIndex = 1;
    expect(manager.checkCanDeclareAnkan()).toEqual([notationToId('4444m'), notationToId('2222p')]);
  });

  it('should check if daiminkan can be declared', () => {
    const state = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
    const manager = new RoundStateManager(state);
    manager.setupWall();
    manager.setupHands();
    // mock hands
    manager.state.roundState.hands = {
      1: [...notationToId('124s13p444m222z14p'), notationToId('2p')[0] + 3],
      2: notationToId('236s1222p444m111z'),
      3: notationToId('458s222s6789m777z'),
      4: notationToId('289s11345p45m111z'),
    };
    manager.state.roundState.currentMovePlayerIndex = 0;
    manager.discardTile(notationToId('2p')[0] + 3);
    expect(manager.checkCanDeclareDaiminkan(2)).toBeTruthy();
    expect(manager.checkCanDeclareDaiminkan(1)).toBeFalsy();
    expect(manager.checkCanDeclareDaiminkan(3)).toBeFalsy();
    expect(manager.checkCanDeclareDaiminkan(4)).toBeFalsy();
  });

  it('should check if shominkan can be declared', () => {
    const state = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
    const manager = new RoundStateManager(state);
    manager.setupWall();
    manager.setupHands();
    // mock hands and melds
    manager.state.roundState.melds = {
      2: [
        {
          type: 'pon',
          tileIds: notationToId('222p'),
          takenId: notationToId('2p')[0],
          takenFrom: 1,
        },
      ],
    };
    manager.state.roundState.hands = {
      1: notationToId('124s133p444m222z14p'),
      2: [...notationToId('236s444m111z'), notationToId('2p')[0] + 3],
      3: notationToId('458s222s6789m777z'),
      4: notationToId('289s11345p45m111z'),
    };
    manager.state.roundState.currentMovePlayerIndex = 1;
    expect(manager.checkCanDeclareShominkan()).toEqual([
      [notationToId('222p'), notationToId('2p')[0] + 3],
    ]);
  });

  it('should check if multiple shominkan can be declared', () => {
    const state = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
    const manager = new RoundStateManager(state);
    manager.setupWall();
    manager.setupHands();
    // mock hands and melds
    manager.state.roundState.melds = {
      2: [
        {
          type: 'pon',
          tileIds: notationToId('222p'),
          takenId: notationToId('2p')[0],
          takenFrom: 1,
        },
        {
          type: 'pon',
          tileIds: notationToId('444m'),
          takenId: notationToId('4m')[0],
          takenFrom: 1,
        },
      ],
    };
    manager.state.roundState.hands = {
      1: notationToId('124s133p444m222z14p'),
      2: [...notationToId('236s111z'), notationToId('2p')[0] + 3, notationToId('4m')[0] + 3],
      3: notationToId('458s222s6789m777z'),
      4: notationToId('289s11345p45m111z'),
    };
    manager.state.roundState.currentMovePlayerIndex = 1;
    expect(manager.checkCanDeclareShominkan()).toEqual([
      [notationToId('222p'), notationToId('2p')[0] + 3],
      [notationToId('444m'), notationToId('4m')[0] + 3],
    ]);
  });

  it('should check if riichi can be declared', () => {
    const state = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
    const manager = new RoundStateManager(state);
    manager.setupWall();
    manager.setupHands();
    // mock hands
    manager.state.roundState.hands = {
      1: notationToId('123s333p444m222z14p'), // tenpai when 1p or 4p discarded
      2: notationToId('236s2222p444m111z'),
      3: notationToId('458s222s6789m777z'),
      4: notationToId('289s11345p45m111z'),
    };
    manager.state.roundState.currentMovePlayerIndex = 0;

    expect(manager.checkCanDeclareRiichi()).toEqual({
      [notationToId('1p')[0]]: [10, 12, 13],
      [notationToId('4p')[0]]: [9, 10],
    });
  });

  it('should check if ron can be declared', () => {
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
    expect(manager.checkCanDeclareRon(1)).toBeTruthy();
  });

  it('should check if ron can not be declared with furiten', () => {
    const state = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
    const manager = new RoundStateManager(state);
    manager.setupWall();
    manager.setupHands();
    const id4p = notationToId('4p')[0];
    // mock deadwall, discards and hands
    manager.state.roundState.deadWall = notationToId('123z556677p567s56m');
    manager.state.roundState.discards = {
      1: notationToId('12z1p'),
      2: notationToId('45p3s'),
      3: notationToId('854p'),
      4: notationToId('1s9p4m'),
    };
    manager.state.roundState.hands = {
      1: notationToId('123s123p123m555z4p'), // tenpai sanshoku yakuhai, wait 1/4p
      2: [...notationToId('234s333p444m111z'), id4p + 1],
      3: notationToId('456s222p6789m777z'),
      4: notationToId('589s1135p445m112z'),
    };
    manager.state.roundState.currentMovePlayerIndex = 1; // player 2
    manager.discardTile(id4p + 1);
    expect(manager.checkCanDeclareRon(1)).toBeFalsy();
  });

  it('should check if double ron can be declared', () => {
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
      1: notationToId('123s123p123m555z4p'), // tenpai sanshoku yakuhai, wait 1/4p
      2: [...notationToId('234s333p444m111z'), id4p + 3],
      3: notationToId('456s222p6789m777z'),
      4: notationToId('44p88m234s345m234m'), // tenpai closed tanyao, wait 4p/8m
    };
    manager.state.roundState.currentMovePlayerIndex = 1; // player 2
    manager.discardTile(id4p + 1);
    expect(manager.checkCanDeclareRon(1)).toBeTruthy();
    expect(manager.checkCanDeclareRon(3)).toBeFalsy();
    expect(manager.checkCanDeclareRon(4)).toBeTruthy();
  });

  it('should check if tsumo can be declared', () => {
    const state = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
    const manager = new RoundStateManager(state);
    manager.setupWall();
    manager.setupHands();
    // mock deadwall, discards and hands
    manager.state.roundState.deadWall = notationToId('123z556677p567s56m');
    manager.state.roundState.discards = {
      1: notationToId('123z'),
      2: notationToId('45p3s'),
      3: notationToId('854p'),
      4: notationToId('1s9p4m'),
    };
    manager.state.roundState.melds = {
      2: [
        {
          type: 'chi',
          tileIds: notationToId('123s'),
          takenId: notationToId('1s')[0],
          takenFrom: 1,
        },
      ],
    };
    manager.state.roundState.hands = {
      1: notationToId('234s333p444m111z'),
      2: notationToId('123p123m555z44p'), // tenpai sanshoku yakuhai, wait 4p
      3: notationToId('456s222p6789m777z'),
      4: notationToId('589s1135p445m112z'),
    };
    manager.state.roundState.currentMovePlayerIndex = 1; // player 2
    expect(manager.checkCanDeclareTsumo()).toBeTruthy();
  });

  it('should serialize and deserialize state', () => {
    const state = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
    const manager = new RoundStateManager(state);
    manager.setupWall();
    manager.setupHands();
    // mock deadwall, discards and hands
    manager.state.roundState.deadWall = notationToId('123z556677p567s56m');
    manager.state.roundState.discards = {
      1: notationToId('123z'),
      2: notationToId('45p3s'),
      3: notationToId('854p'),
      4: notationToId('1s9p4m'),
    };
    manager.state.roundState.melds = {
      2: [
        {
          type: 'chi',
          tileIds: notationToId('123s'),
          takenId: notationToId('1s')[0],
          takenFrom: 1,
        },
      ],
    };
    manager.state.roundState.hands = {
      1: notationToId('234s333p444m111z'),
      2: notationToId('123p123m555z44p'), // tenpai sanshoku yakuhai, wait 4p
      3: notationToId('456s222p6789m777z'),
      4: notationToId('589s1135p445m112z'),
    };
    manager.state.roundState.currentMovePlayerIndex = 1; // player 2

    expect(deserializeState(serializeState(state))).toEqual(state);
  });
});

it('does not offer a kan without a live-wall tile to replenish the dead wall', () => {
  const state = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
  state.roundState.hands[1] = notationToId('1111m234p567s1234z');
  const manager = new RoundStateManager(state);
  expect(manager.getKanStatus()).toBe('forbidden');
  expect(manager.checkCanDeclareAnkan()).toBe(false);
});
