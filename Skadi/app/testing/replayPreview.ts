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

import type { ReplayGame } from '../../../Common/replay/model';
import { fixturePlayer, fixturePlayers, roundResultFixture, sceneFixture } from './sceneFixtures';

export function previewReplay(portrait: string): ReplayGame {
  const hand = sceneFixture('initial-deal').hand.slice(0, 13);
  const remaining = Array.from({ length: 136 }, (_, id) => id).filter((id) => !hand.includes(id));
  const hands = [hand, ...[0, 1, 2].map((seat) => remaining.slice(seat * 13, seat * 13 + 13))];
  const wall = [...hands.flat(), ...remaining.slice(39)];
  const events = remaining.slice(39, 55).flatMap((tile, index) => [
    { type: 'draw' as const, seat: index % 4, tile },
    { type: 'discard' as const, seat: index % 4, tile },
  ]);
  return {
    version: 1,
    pantheonPlayers: true,
    id: '00000000-0000-4000-8000-000000000001',
    redDora: true,
    tonpuusen: false,
    scores: [35600, 16400, 25000, 25000],
    players: fixturePlayers.map((id, seat) => ({
      id,
      name: seat ? `Player ${seat + 1}` : 'Preview player',
      characterId: portrait,
    })),
    rounds: Array.from({ length: 12 }, (_, index) => ({
      index: index % 8,
      honba: Math.floor(index / 8),
      riichi: 0,
      scores: [25000, 25000, 25000, 25000],
      hands,
      indicators: [wall.at(-10)!],
      wall,
      deadWall: wall.slice(-14),
      events,
      result: {
        ...roundResultFixture('ron'),
        revealedHands: { [fixturePlayer]: { hand, winningTile: remaining[55] } },
        deadWall: { dora: [wall.at(-10)!], ura: [wall.at(-9)!] },
      },
    })),
  };
}
