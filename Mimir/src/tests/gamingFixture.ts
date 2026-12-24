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

import type { ReplayGame } from '../../../Common/replay/model.js';

export function gamingFixture(
  matchId = 'gaming-test',
  finishedAt = '2026-11-29T12:00:00.000Z'
): ReplayGame {
  return {
    version: 1,
    id: matchId,
    redDora: true,
    tonpuusen: false,
    players: [1, 2, 3, 4].map((id) => ({ id, name: 'NoName' })),
    scores: [15000, 45000, 30000, 10000],
    finishedAt,
    rounds: [
      {
        index: 1,
        honba: 0,
        riichi: 0,
        scores: [25000, 25000, 25000, 25000],
        hands: [[], [], [], []],
        indicators: [12],
        events: [],
        result: {
          type: 'egress_endOfRoundConfirmation',
          indicators: [12],
          status: {
            type: 'tsumo',
            roundIndex: 1,
            honbaCount: 0,
            riichi: [],
            winnerId: 2,
            han: 1,
            fu: 30,
            yaku: { 32: 1 },
            points: [],
          },
          settlement: { scores: {}, riichiPool: { before: 0, after: 0 } },
          revealedHands: { 2: { hand: [19, 55], winningTile: 91 } },
        },
      },
    ],
  };
}
