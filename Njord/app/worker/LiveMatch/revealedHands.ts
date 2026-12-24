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

import type { CurrentState } from '../CurrentState';

/** Only public round-end hands cross the player projection boundary. */
export function revealedHands(
  status: Round,
  round: CurrentState['roundState'],
  waitsForHand?: (player: number) => TileWait[]
): Record<number, RoundHandReveal> {
  const players =
    status.type === 'ron'
      ? status.wins.map((win) => win.winnerId)
      : status.type === 'tsumo'
        ? [status.winnerId]
        : status.type === 'draw'
          ? status.tenpaiIds
          : status.player === undefined
            ? []
            : [status.player];
  const winningTile =
    status.type === 'ron' ? (round.tileToRob ?? round.discards[status.loserId]?.at(-1)) : undefined;
  return Object.fromEntries(
    players.map((player) => [
      player,
      {
        hand: [...(round.hands[player] ?? [])],
        ...(winningTile === undefined ? {} : { winningTile }),
        ...(status.type === 'tsumo' ? { drawnTile: round.hands[player]?.at(-1) } : {}),
        ...(status.type === 'draw' && waitsForHand ? { waits: waitsForHand(player) } : {}),
      },
    ])
  );
}
