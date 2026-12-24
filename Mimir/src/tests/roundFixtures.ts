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

import { Round } from 'tsclients/proto/atoms.pb.js';
import { Yaku } from '../helpers/yaku.js';

const win = {
  roundIndex: 2,
  honba: 1,
  riichiBets: [2],
  winnerId: 2,
  loserId: 3,
  paoPlayerId: 0,
  openHand: false,
  han: 1,
  fu: 30,
  yaku: [Yaku.TANYAO],
  dora: 0,
  uradora: 0,
  kandora: 0,
  kanuradora: 0,
};

export const roundFixtures: Array<[string, Round]> = [
  ['ron', { ron: { ...win } }],
  [
    'tsumo',
    {
      tsumo: {
        roundIndex: 2,
        honba: 1,
        riichiBets: [2],
        winnerId: 2,
        paoPlayerId: 0,
        openHand: false,
        han: 1,
        fu: 30,
        yaku: [Yaku.TANYAO],
        dora: 0,
        uradora: 0,
        kandora: 0,
        kanuradora: 0,
      },
    },
  ],
  ['draw', { draw: { roundIndex: 2, honba: 1, riichiBets: [2], tempai: [1, 2] } }],
  ['abort', { abort: { roundIndex: 2, honba: 1, riichiBets: [2] } }],
  ['chombo', { chombo: { loserIds: [3], roundIndex: 2, honba: 1 } }],
  ['nagashi', { nagashi: { roundIndex: 2, honba: 1, riichiBets: [2], tempai: [2], nagashi: [2] } }],
  [
    'multiron',
    {
      multiron: {
        roundIndex: 2,
        honba: 1,
        riichiBets: [2],
        loserId: 3,
        multiRon: 2,
        wins: [{ ...win }, { ...win, winnerId: 4 }],
      },
    },
  ],
];
