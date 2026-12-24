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

describe('should check if chi can be declared', () => {
  it('edge chi', () => {
    const state = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
    const manager = new RoundStateManager(state);
    manager.setupWall();
    manager.setupHands();
    // mock hands
    manager.state.roundState.hands = {
      1: notationToId('124s123p444m222z14p'),
      2: notationToId('236s1234p444m111z'),
      3: notationToId('458s222p6789m777z'),
      4: notationToId('289s11345p45m111z'),
    };
    manager.state.roundState.currentMovePlayerIndex = 0;
    manager.discardTile(notationToId('1p')[0]);
    expect(manager.checkCanDeclareChi(2)).toEqual([notationToId('23p')]);
    expect(manager.checkCanDeclareChi(1)).toBeFalsy();
    expect(manager.checkCanDeclareChi(3)).toBeFalsy();
    expect(manager.checkCanDeclareChi(4)).toBeFalsy();
  });

  it('near edge chi', () => {
    const state = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
    const manager = new RoundStateManager(state);
    manager.setupWall();
    manager.setupHands();
    // mock hands
    manager.state.roundState.hands = {
      1: notationToId('124s123p444m222z14p'),
      2: notationToId('236s1234p444m111z'),
      3: notationToId('458s222p6789m777z'),
      4: notationToId('289s11345p45m111z'),
    };
    manager.state.roundState.currentMovePlayerIndex = 0;
    manager.discardTile(notationToId('2p')[0]);
    expect(manager.checkCanDeclareChi(2)).toEqual([notationToId('13p'), notationToId('34p')]);
    expect(manager.checkCanDeclareChi(1)).toBeFalsy();
    expect(manager.checkCanDeclareChi(3)).toBeFalsy();
    expect(manager.checkCanDeclareChi(4)).toBeFalsy();
  });

  it('central chi', () => {
    const state = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
    const manager = new RoundStateManager(state);
    manager.setupWall();
    manager.setupHands();
    // mock hands
    manager.state.roundState.hands = {
      1: notationToId('124s123p444m222z14p'),
      2: notationToId('23s23456p444m111z'),
      3: notationToId('458s222p6789m777z'),
      4: notationToId('289s11345p45m111z'),
    };
    manager.state.roundState.currentMovePlayerIndex = 0;
    manager.discardTile(notationToId('4p')[0]);
    expect(manager.checkCanDeclareChi(2)).toEqual([
      notationToId('23p'),
      notationToId('35p'),
      notationToId('56p'),
    ]);
    expect(manager.checkCanDeclareChi(1)).toBeFalsy();
    expect(manager.checkCanDeclareChi(3)).toBeFalsy();
    expect(manager.checkCanDeclareChi(4)).toBeFalsy();
  });

  it('chi with akadora', () => {
    const state = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
    const manager = new RoundStateManager(state);
    manager.setupWall();
    manager.setupHands();
    // mock hands
    manager.state.roundState.hands = {
      1: notationToId('124s123p444m222z14p'),
      2: [...notationToId('2s2345p'), notationToId('5p')[0] + 3, ...notationToId('6p444m111z')],
      3: notationToId('458s222p6789m777z'),
      4: notationToId('289s11345p45m111z'),
    };
    manager.state.roundState.currentMovePlayerIndex = 0;
    manager.discardTile(notationToId('4p')[0]);
    expect(manager.checkCanDeclareChi(2)).toEqual([
      notationToId('23p'),
      notationToId('35p'),
      [...notationToId('3p'), notationToId('5p')[0] + 3],
      notationToId('56p'),
      [notationToId('5p')[0] + 3, ...notationToId('6p')],
    ]);
    expect(manager.checkCanDeclareChi(1)).toBeFalsy();
    expect(manager.checkCanDeclareChi(3)).toBeFalsy();
    expect(manager.checkCanDeclareChi(4)).toBeFalsy();
  });
});

it('offers all five sequences/red-five choices even when the red tile is first in hand', () => {
  const state = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
  state.roundState.wall = [135];
  state.roundState.discards[1] = [12];
  state.roundState.hands[2] = [19, 4, 8, 16, 20];
  const manager = new RoundStateManager(state);
  expect(manager.checkCanDeclareChi(2)).toEqual([
    [4, 8],
    [8, 16],
    [8, 19],
    [16, 20],
    [19, 20],
  ]);
  state.roundState.riichi[2] = 1;
  expect(manager.checkCanDeclareChi(2)).toBe(false);
});
