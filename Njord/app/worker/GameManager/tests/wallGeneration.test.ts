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
import { GameStateManager } from '../GameStateManager';
import { makeNewState } from '../../CurrentState';
import { rulesets } from '../../../rulesets/Rulesets';
import { WallGenerator } from '../../../util/random';

it('keeps one seeded wall sequence for dealer repeats and subsequent rounds', () => {
  const state = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
  const expected = new WallGenerator('session-walls');
  const walls: { wall: number[]; deadWall: number[]; diceValue: number }[] = [];
  const manager = new GameStateManager('seeded', state, vi.fn(), {
    wallSeed: 'session-walls',
    onAction: (action, current) => {
      if (action.type === 'wallReady')
        walls.push({
          wall: [...action.wall],
          deadWall: [...action.deadWall],
          diceValue: current.roundState.diceValue,
        });
    },
  });
  for (const [round, honba] of [
    [0, 0],
    [0, 1],
    [1, 0],
    [1, 0],
  ]) {
    state.currentRound = round;
    state.honbaCount = honba;
    manager.nextRound();
    const next = expected.next();
    expect(walls.at(-1)).toEqual({
      wall: next.wall.slice(14).reverse(),
      deadWall: next.wall.slice(0, 14),
      diceValue: next.dice[0] + next.dice[1],
    });
    const dealt = state.roundState;
    expect(dealt.wall).toHaveLength(69);
    const tiles = [...dealt.wall, ...dealt.deadWall, ...Object.values(dealt.hands).flat()];
    expect(new Set(tiles).size).toBe(136);
  }
  expect(walls).toHaveLength(4);
  expect(walls[2].wall).not.toEqual(walls[3].wall);
});
