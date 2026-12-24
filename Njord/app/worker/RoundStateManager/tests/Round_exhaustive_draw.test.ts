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

describe('Exhaustive draw', () => {
  it('should properly declare exhaustive draw; 3 tenpais', () => {
    const state = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
    const manager = new RoundStateManager(state);
    manager.setupWall();
    manager.setupHands();
    // mock wall and hands
    manager.state.roundState.wall = [];
    manager.state.roundState.hands = {
      1: notationToId('123s123p444m222z4p'), // tenpai
      2: notationToId('234s333p444m111z4p'), // tenpai
      3: notationToId('456s222p6789m777z'), // tenpai
      4: notationToId('589s1135p445m112z'), // noten
    };
    const actionMock = vi.fn();
    manager.onAction(actionMock);
    manager.drawDeclared();
    expect(actionMock).toHaveBeenCalledWith({
      type: 'drawDeclared',
      moveIdx: expect.any(Number),
      outcome: {
        type: 'draw',
        tenpaiIds: [1, 2, 3],
        riichi: [],
        roundIndex: 0,
        honbaCount: 0,
        points: [
          { from: 4, to: 1, amount: 1000 },
          { from: 4, to: 2, amount: 1000 },
          { from: 4, to: 3, amount: 1000 },
        ],
      },
    });
  });

  it('should properly declare exhaustive draw; 2 tenpais', () => {
    const state = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
    const manager = new RoundStateManager(state);
    manager.setupWall();
    manager.setupHands();
    // mock wall and hands
    manager.state.roundState.wall = [];
    manager.state.roundState.hands = {
      1: notationToId('123s123p444m222z4p'), // tenpai
      2: notationToId('124s133p448m112z4p'), // noten
      3: notationToId('456s222p6789m777z'), // tenpai
      4: notationToId('589s1135p445m112z'), // noten
    };
    const actionMock = vi.fn();
    manager.onAction(actionMock);
    manager.drawDeclared();
    expect(actionMock).toHaveBeenCalledWith({
      type: 'drawDeclared',
      moveIdx: expect.any(Number),
      outcome: {
        type: 'draw',
        tenpaiIds: [1, 3],
        riichi: [],
        roundIndex: 0,
        honbaCount: 0,
        points: [
          { from: 2, to: 1, amount: 1500 },
          { from: 4, to: 3, amount: 1500 },
        ],
      },
    });
  });

  it('should properly declare exhaustive draw; 1 tenpai', () => {
    const state = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
    const manager = new RoundStateManager(state);
    manager.setupWall();
    manager.setupHands();
    // mock wall and hands
    manager.state.roundState.wall = [];
    manager.state.roundState.hands = {
      1: notationToId('123s145p489m244z4p'), // noten
      2: notationToId('124s133p448m112z4p'), // noten
      3: notationToId('456s222p6789m777z'), // tenpai
      4: notationToId('589s1135p445m112z'), // noten
    };
    const actionMock = vi.fn();
    manager.onAction(actionMock);
    manager.drawDeclared();
    expect(actionMock).toHaveBeenCalledWith({
      type: 'drawDeclared',
      moveIdx: expect.any(Number),
      outcome: {
        type: 'draw',
        tenpaiIds: [3],
        riichi: [],
        roundIndex: 0,
        honbaCount: 0,
        points: [
          { from: 1, to: 3, amount: 1000 },
          { from: 2, to: 3, amount: 1000 },
          { from: 4, to: 3, amount: 1000 },
        ],
      },
    });
  });

  it('should properly declare exhaustive draw; all tenpai', () => {
    const state = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
    const manager = new RoundStateManager(state);
    manager.setupWall();
    manager.setupHands();
    // mock wall and hands
    manager.state.roundState.wall = [];
    manager.state.roundState.hands = {
      1: notationToId('123s123p444m222z4p'), // tenpai
      2: notationToId('234s333p444m111z4p'), // tenpai
      3: notationToId('456s222p6789m777z'), // tenpai
      4: notationToId('789s11345p45m111z'), // tenpai
    };
    const actionMock = vi.fn();
    manager.onAction(actionMock);
    manager.drawDeclared();
    expect(actionMock).toHaveBeenCalledWith({
      type: 'drawDeclared',
      moveIdx: expect.any(Number),
      outcome: {
        type: 'draw',
        tenpaiIds: [1, 2, 3, 4],
        riichi: [],
        roundIndex: 0,
        honbaCount: 0,
        points: [],
      },
    });
  });

  it('should properly declare exhaustive draw; all noten', () => {
    const state = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
    const manager = new RoundStateManager(state);
    manager.setupWall();
    manager.setupHands();
    // mock wall and hands
    manager.state.roundState.wall = [];
    manager.state.roundState.hands = {
      1: notationToId('124s123p444m222z4p'), // tenpai
      2: notationToId('236s333p444m111z4p'), // tenpai
      3: notationToId('458s222p6789m777z'), // tenpai
      4: notationToId('289s11345p45m111z'), // tenpai
    };
    const actionMock = vi.fn();
    manager.onAction(actionMock);
    manager.drawDeclared();
    expect(actionMock).toHaveBeenCalledWith({
      type: 'drawDeclared',
      moveIdx: expect.any(Number),
      outcome: {
        type: 'draw',
        tenpaiIds: [],
        riichi: [],
        roundIndex: 0,
        honbaCount: 0,
        points: [],
      },
    });
  });
});
