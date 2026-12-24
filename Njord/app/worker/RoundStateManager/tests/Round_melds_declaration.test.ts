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
import { makeNewState } from '../../CurrentState';

describe('Melds declaration', () => {
  it('should properly declare chi', () => {
    const state = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
    const manager = new RoundStateManager(state);
    manager.setupWall();
    manager.setupHands();
    // mock hands
    manager.state.roundState.hands = {
      1: notationToId('124s123p444m222z24p'),
      2: notationToId('236s3334p444m111z'),
      3: notationToId('458s222p6789m777z'),
      4: notationToId('289s11345p45m111z'),
    };
    manager.state.roundState.currentMovePlayerIndex = 0;
    manager.discardTile(notationToId('2p')[0]);
    const actionMock = vi.fn();
    manager.onAction(actionMock);
    manager.declareChi(2, notationToId('34p'));

    const meld = {
      type: 'chi',
      takenId: notationToId('2p')[0],
      takenFrom: 1,
      tileIds: expect.arrayContaining(notationToId('234p')),
    };

    expect(manager.state.roundState.currentMovePlayerIndex).toBe(1);
    expect(manager.state.roundState.discards[1]).not.toContain(notationToId('2p')[0]);
    expect(manager.state.roundState.melds[2]).toContainEqual(meld);
    expect(manager.state.roundState.hands[2]).not.toContain(notationToId('2p')[0]);
    expect(manager.state.roundState.hands[2]).not.toContain(notationToId('3p')[0]);
    expect(manager.state.roundState.hands[2]).not.toContain(notationToId('4p')[0]);

    expect(actionMock).toHaveBeenCalledWith({
      type: 'meldDeclared',
      moveIdx: expect.any(Number),
      player: 2,
      meld,
    });
  });

  it('should properly declare pon', () => {
    const state = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
    const manager = new RoundStateManager(state);
    manager.setupWall();
    manager.setupHands();

    const id3p = notationToId('3p')[0];

    // mock hands
    manager.state.roundState.hands = {
      1: [...notationToId('124s12p444m222z23s'), id3p],
      2: [...notationToId('236s4p444m111z'), id3p + 1, id3p + 2, id3p + 3],
      3: notationToId('458s222p6789m777z'),
      4: notationToId('289s11456p45m111z'),
    };
    manager.state.roundState.currentMovePlayerIndex = 0;
    manager.discardTile(id3p);
    const actionMock = vi.fn();
    manager.onAction(actionMock);
    manager.declarePon(2, [id3p + 1, id3p + 2]);

    const meld = {
      type: 'pon',
      takenId: id3p,
      takenFrom: 1,
      tileIds: expect.arrayContaining([id3p, id3p + 1, id3p + 2]),
    };

    expect(manager.state.roundState.currentMovePlayerIndex).toBe(1);
    expect(manager.state.roundState.discards[1]).not.toContain(id3p);
    expect(manager.state.roundState.melds[2]).toContainEqual(meld);
    expect(manager.state.roundState.hands[2]).not.toContain(id3p);
    expect(manager.state.roundState.hands[2]).not.toContain(id3p + 1);
    expect(manager.state.roundState.hands[2]).not.toContain(id3p + 2);

    expect(actionMock).toHaveBeenCalledWith({
      type: 'meldDeclared',
      moveIdx: expect.any(Number),
      player: 2,
      meld,
    });
  });

  it('should properly declare daiminkan', () => {
    const state = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
    const manager = new RoundStateManager(state);
    manager.setupWall();
    manager.setupHands();

    const id3p = notationToId('3p')[0];

    // mock hands
    manager.state.roundState.hands = {
      1: [...notationToId('124s12p444m222z23s'), id3p],
      2: [...notationToId('236s4p444m111z'), id3p + 1, id3p + 2, id3p + 3],
      3: notationToId('458s222p6789m777z'),
      4: notationToId('289s11456p45m111z'),
    };
    manager.state.roundState.currentMovePlayerIndex = 0;
    manager.discardTile(id3p);
    const actionMock = vi.fn();
    manager.onAction(actionMock);
    manager.declareDaiminkan(2, [id3p + 1, id3p + 2, id3p + 3]);

    const meld = {
      type: 'daiminkan',
      takenId: id3p,
      takenFrom: 1,
      tileIds: expect.arrayContaining([id3p, id3p + 1, id3p + 2, id3p + 3]),
    };

    expect(manager.state.roundState.currentMovePlayerIndex).toBe(1);
    expect(manager.state.roundState.discards[1]).not.toContain(id3p);
    expect(manager.state.roundState.melds[2]).toContainEqual(meld);
    expect(manager.state.roundState.hands[2]).not.toContain(id3p);
    expect(manager.state.roundState.hands[2]).not.toContain(id3p + 1);
    expect(manager.state.roundState.hands[2]).not.toContain(id3p + 2);
    expect(manager.state.roundState.hands[2]).not.toContain(id3p + 3);

    expect(actionMock).toHaveBeenCalledWith({
      type: 'meldDeclared',
      moveIdx: expect.any(Number),
      player: 2,
      meld,
    });
  });

  it('should properly declare ankan', () => {
    const state = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
    const manager = new RoundStateManager(state);
    manager.setupWall();
    manager.setupHands();

    const id3p = notationToId('3p')[0];

    // mock hands
    manager.state.roundState.hands = {
      1: notationToId('124s12p444m222z234s'),
      2: [...notationToId('236s4p444m111z'), id3p, id3p + 1, id3p + 2, id3p + 3],
      3: notationToId('458s222p6789m777z'),
      4: notationToId('289s11456p45m111z'),
    };
    manager.state.roundState.currentMovePlayerIndex = 1; // player 2
    const actionMock = vi.fn();
    manager.onAction(actionMock);
    manager.declareAnkan([id3p, id3p + 1, id3p + 2, id3p + 3]);

    const meld: MeldAnkan = {
      type: 'ankan',
      tileIds: expect.arrayContaining([id3p, id3p + 1, id3p + 2, id3p + 3]),
    };

    expect(manager.state.roundState.currentMovePlayerIndex).toBe(1);
    expect(manager.state.roundState.melds[2]).toContainEqual(meld);
    expect(manager.state.roundState.hands[2]).not.toContain(id3p);
    expect(manager.state.roundState.hands[2]).not.toContain(id3p + 1);
    expect(manager.state.roundState.hands[2]).not.toContain(id3p + 2);
    expect(manager.state.roundState.hands[2]).not.toContain(id3p + 3);

    expect(actionMock).toHaveBeenCalledWith({
      type: 'meldDeclared',
      moveIdx: expect.any(Number),
      player: 2,
      meld,
    });
  });

  it('should properly declare shominkan', () => {
    const state = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
    const manager = new RoundStateManager(state);
    manager.setupWall();
    manager.setupHands();

    const id3p = notationToId('3p')[0];

    // mock hands and melds
    manager.state.roundState.hands = {
      1: notationToId('124s12p444m222z234s'),
      2: [...notationToId('236s4p444m111z'), id3p],
      3: notationToId('458s222p6789m777z'),
      4: notationToId('289s11456p45m111z'),
    };
    const origMeld: MeldPon = {
      type: 'pon',
      takenId: id3p + 2,
      tileIds: [id3p + 1, id3p + 2, id3p + 3],
      takenFrom: 1,
    };
    manager.state.roundState.melds = {
      2: [origMeld],
    };
    manager.state.roundState.currentMovePlayerIndex = 1; // player 2
    const actionMock = vi.fn();
    manager.onAction(actionMock);
    manager.declareShominkan(id3p);

    const meld: MeldShominkan = {
      type: 'shominkan',
      takenFrom: 1,
      takenId: id3p + 2,
      tileIds: expect.arrayContaining([id3p, id3p + 1, id3p + 2, id3p + 3]),
      upgradeTileId: id3p,
    };

    expect(manager.state.roundState.currentMovePlayerIndex).toBe(1);
    expect(manager.state.roundState.melds[2]).toContainEqual(meld);
    expect(manager.state.roundState.melds[2]).not.toContainEqual(origMeld);
    expect(manager.state.roundState.hands[2]).not.toContain(id3p);
    expect(manager.state.roundState.hands[2]).not.toContain(id3p + 1);
    expect(manager.state.roundState.hands[2]).not.toContain(id3p + 2);
    expect(manager.state.roundState.hands[2]).not.toContain(id3p + 3);

    expect(actionMock).toHaveBeenCalledWith({
      type: 'meldDeclared',
      moveIdx: expect.any(Number),
      player: 2,
      meld,
    });
  });
});
