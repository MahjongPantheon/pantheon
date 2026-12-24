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

import { decideByActionPriority } from './actionsPriority';

describe('actionsPriority', () => {
  it('should decide to chi if one players declares chi and other pass', () => {
    const actions: PlayerIngressReaction[] = [
      { type: 'pass', player: 3 },
      { type: 'pass', player: 4 },
      {
        type: 'declareMeld',
        player: 1,
        meld: { type: 'chi', takenId: 2, tileIds: [1, 2, 3], takenFrom: 2 },
      },
    ];
    expect(decideByActionPriority(actions)).toEqual({
      type: 'declareMeld',
      player: 1,
      meld: { type: 'chi', takenId: 2, tileIds: [1, 2, 3], takenFrom: 2 },
    });
  });

  it('should decide to pon if pon and chi declared', () => {
    const actions: PlayerIngressReaction[] = [
      { type: 'pass', player: 4 },
      {
        type: 'declareMeld',
        player: 1,
        meld: { type: 'chi', takenId: 2, tileIds: [1, 2, 3], takenFrom: 2 },
      },
      {
        type: 'declareMeld',
        player: 3,
        meld: { type: 'pon', takenId: 2, tileIds: [2, 2, 2], takenFrom: 2 },
      },
    ];

    expect(decideByActionPriority(actions)).toEqual({
      type: 'declareMeld',
      player: 3,
      meld: { type: 'pon', takenId: 2, tileIds: [2, 2, 2], takenFrom: 2 },
    });
  });

  it('should decide to kan if kan and chi declared', () => {
    const actions: PlayerIngressReaction[] = [
      { type: 'pass', player: 4 },
      {
        type: 'declareMeld',
        player: 1,
        meld: { type: 'chi', takenId: 2, tileIds: [1, 2, 3], takenFrom: 2 },
      },
      {
        type: 'declareMeld',
        player: 3,
        meld: { type: 'daiminkan', takenId: 2, tileIds: [2, 2, 2, 2], takenFrom: 2 },
      },
    ];

    expect(decideByActionPriority(actions)).toEqual({
      type: 'declareMeld',
      player: 3,
      meld: { type: 'daiminkan', takenId: 2, tileIds: [2, 2, 2, 2], takenFrom: 2 },
    });
  });

  it('should decide to ron if ron, pon and chi declared', () => {
    const actions: PlayerIngressReaction[] = [
      { type: 'declareRon', player: 4 },
      {
        type: 'declareMeld',
        player: 1,
        meld: { type: 'chi', takenId: 2, tileIds: [1, 2, 3], takenFrom: 2 },
      },
      {
        type: 'declareMeld',
        player: 3,
        meld: { type: 'pon', takenId: 2, tileIds: [2, 2, 2], takenFrom: 2 },
      },
    ];

    expect(decideByActionPriority(actions)).toEqual({
      type: 'declareRon',
      players: [4],
    });
  });
});
