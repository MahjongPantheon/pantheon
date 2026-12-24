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
import { rulesets } from '../../../rulesets/Rulesets';
import { makeNewState } from '../../CurrentState';

describe('Round state manager', () => {
  it('should properly set up wall and hands', () => {
    const state = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
    const manager = new RoundStateManager(state);
    manager.setupWall();
    expect(manager.state.roundState.deadWall).toHaveLength(14);
    expect(manager.state.roundState.wall).toHaveLength(136 - 14);
    const wc = [...manager.state.roundState.wall]; // wall copy

    manager.setupHands();
    expect(manager.state.roundState.wall).toHaveLength(136 - 14 - 4 * 13 - 1);

    // dealer: 14 tiles
    expect(manager.state.roundState.hands[1]).toHaveLength(14);
    // others: 13 tiles
    expect(manager.state.roundState.hands[2]).toHaveLength(13);
    expect(manager.state.roundState.hands[3]).toHaveLength(13);
    expect(manager.state.roundState.hands[4]).toHaveLength(13);

    expect(manager.state.roundState.hands[1]).toEqual([
      wc[0],
      wc[1],
      wc[2],
      wc[3],
      wc[16],
      wc[17],
      wc[18],
      wc[19],
      wc[32],
      wc[33],
      wc[34],
      wc[35],
      wc[48],
      wc[52],
    ]);

    expect(manager.state.roundState.hands[2]).toEqual([
      wc[4],
      wc[5],
      wc[6],
      wc[7],
      wc[20],
      wc[21],
      wc[22],
      wc[23],
      wc[36],
      wc[37],
      wc[38],
      wc[39],
      wc[49],
    ]);

    expect(manager.state.roundState.hands[3]).toEqual([
      wc[8],
      wc[9],
      wc[10],
      wc[11],
      wc[24],
      wc[25],
      wc[26],
      wc[27],
      wc[40],
      wc[41],
      wc[42],
      wc[43],
      wc[50],
    ]);

    expect(manager.state.roundState.hands[4]).toEqual([
      wc[12],
      wc[13],
      wc[14],
      wc[15],
      wc[28],
      wc[29],
      wc[30],
      wc[31],
      wc[44],
      wc[45],
      wc[46],
      wc[47],
      wc[51],
    ]);
  });

  it('should properly take next tile in wall', () => {
    const state = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
    const manager = new RoundStateManager(state);
    manager.setupWall();
    const wc = [...manager.state.roundState.wall]; // wall copy
    manager.setupHands();
    manager.takeNextTile();
    expect(manager.state.roundState.hands[1]).toContain(wc[0]);
    expect(manager.state.roundState.wall).not.toContain(wc[0]);
  });

  it('should properly discard a tile', () => {
    const state = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
    const manager = new RoundStateManager(state);
    manager.setupWall();
    manager.setupHands();
    const tileToDiscard = manager.state.roundState.hands[1][3];
    manager.discardTile(tileToDiscard);
    expect(manager.state.roundState.hands[1]).not.toContain(tileToDiscard);
    expect(manager.state.roundState.discards[1]).toContain(tileToDiscard);
  });

  it('should properly discard a tile and declare riichi', () => {
    const state = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
    const manager = new RoundStateManager(state);
    manager.setupWall();
    manager.setupHands();
    const tileToDiscard = manager.state.roundState.hands[1][3];
    manager.discardTile(tileToDiscard, true);
    expect(manager.state.roundState.hands[1]).not.toContain(tileToDiscard);
    expect(manager.state.roundState.discards[1]).toContain(tileToDiscard);
  });
});
