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

export function socketSnapshot(): ServerSideServerToClientPayloads['gameSnapshot'] {
  return {
    matchId: '00000000-0000-4000-8000-000000000001',
    players: [1, -1, -2, -3],
    hand: [0, 4, 8, 16, 36, 40, 44, 52, 72, 76, 80, 108, 109, 120],
    handsLengths: { 1: 14, '-1': 13, '-2': 13, '-3': 13 },
    discards: { 1: [], '-1': [], '-2': [], '-3': [] },
    melds: { 1: [], '-1': [], '-2': [], '-3': [] },
    riichi: {},
    scores: { 1: 25000, '-1': 25000, '-2': 25000, '-3': 25000 },
    currentRound: 0,
    honbaCount: 0,
    riichiCount: 0,
    currentPlayer: 1,
    currentMoveIdx: 0,
    indicators: [100],
    tilesRemaining: 69,
    drawnTile: { player: 1, tile: 120 },
    isFuriten: false,
    redDora: true,
    discardableTiles: [0, 4, 8, 16, 36, 40, 44, 52, 72, 76, 80, 108, 109, 120],
    botPlayers: [-1, -2, -3],
    cosmetics: {
      1: { riichiStick: 'classic' },
      '-1': { riichiStick: 'classic' },
      '-2': { riichiStick: 'classic' },
      '-3': { riichiStick: 'classic' },
    },
    timing: {
      serverNow: 1800000000000,
      turnMs: 5000,
      reserveMs: { 1: 20000, '-1': 20000, '-2': 20000, '-3': 20000 },
      clocks: {
        1: {
          requestId: 1,
          kind: 'decision',
          startedAt: 1800000000000,
          turnMs: 5000,
          reserveMs: 20000,
          expiresAt: 1800000025000,
        },
      },
    },
  };
}
