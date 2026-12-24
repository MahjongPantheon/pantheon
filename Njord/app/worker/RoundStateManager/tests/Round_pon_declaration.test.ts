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

describe('should check if pon can be declared', () => {
  it.each([4, 13, 22])(
    'offers valid pon tiles when the discarded five is red (type %i)',
    (type) => {
      const state = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
      state.roundState.wall = [135];
      const base = type * 4;
      state.roundState.discards[1] = [base + 3];
      state.roundState.hands[2] = [base, base + 1, base + 2];
      const manager = new RoundStateManager(state);
      expect(manager.checkCanDeclarePon(2)).toEqual([[base, base + 2]]);
    }
  );

  it('pon to shimocha', () => {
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
    expect(manager.checkCanDeclarePon(2)).toEqual([[40, 42]]);
    expect(manager.checkCanDeclarePon(1)).toBeFalsy();
    expect(manager.checkCanDeclarePon(3)).toBeFalsy();
    expect(manager.checkCanDeclarePon(4)).toBeFalsy();
  });

  it('pon to toimen', () => {
    const state = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
    const manager = new RoundStateManager(state);
    manager.setupWall();
    manager.setupHands();
    // mock hands
    manager.state.roundState.hands = {
      1: [...notationToId('124s13p444m222z14p'), notationToId('2p')[0] + 3],
      2: notationToId('458s222s6789m777z'),
      3: notationToId('236s1222p444m111z'),
      4: notationToId('289s11345p45m111z'),
    };
    manager.state.roundState.currentMovePlayerIndex = 0;
    manager.discardTile(notationToId('2p')[0] + 3);
    expect(manager.checkCanDeclarePon(3)).toEqual([[40, 42]]);
    expect(manager.checkCanDeclarePon(1)).toBeFalsy();
    expect(manager.checkCanDeclarePon(2)).toBeFalsy();
    expect(manager.checkCanDeclarePon(4)).toBeFalsy();
  });

  it('pon to kamicha', () => {
    const state = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
    const manager = new RoundStateManager(state);
    manager.setupWall();
    manager.setupHands();
    // mock hands
    manager.state.roundState.hands = {
      1: [...notationToId('124s13p444m222z14p'), notationToId('2p')[0] + 3],
      2: notationToId('289s11345p45m111z'),
      3: notationToId('458s222s6789m777z'),
      4: notationToId('236s1222p444m111z'),
    };
    manager.state.roundState.currentMovePlayerIndex = 0;
    manager.discardTile(notationToId('2p')[0] + 3);
    expect(manager.checkCanDeclarePon(4)).toEqual([[40, 42]]);
    expect(manager.checkCanDeclarePon(1)).toBeFalsy();
    expect(manager.checkCanDeclarePon(2)).toBeFalsy();
    expect(manager.checkCanDeclarePon(3)).toBeFalsy();
  });

  it('pon with akadora', () => {
    const state = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
    const manager = new RoundStateManager(state);
    manager.setupWall();
    manager.setupHands();
    // mock hands
    manager.state.roundState.hands = {
      1: [...notationToId('124s13p444m222z14p'), notationToId('5p')[0] + 2],
      2: [...notationToId('236s155p'), notationToId('5p')[0] + 3, ...notationToId('444m111z')],
      3: notationToId('458s222s6789m777z'),
      4: notationToId('289s11345p45m111z'),
    };
    manager.state.roundState.currentMovePlayerIndex = 0;
    manager.discardTile(notationToId('5p')[0] + 2);
    expect(manager.checkCanDeclarePon(2)).toEqual([
      [55, 52],
      [52, 53],
    ]);
    expect(manager.checkCanDeclarePon(1)).toBeFalsy();
    expect(manager.checkCanDeclarePon(3)).toBeFalsy();
    expect(manager.checkCanDeclarePon(4)).toBeFalsy();
  });
});
