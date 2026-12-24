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

import { GHOST_PLAYER_ID } from '../../../../Common/constants.js';
import { Repository } from '../../services/Repository';
import { EventEntity } from '../../entities/Event.entity';
import { getRoundsOfSessions } from './helpers/getRoundsOfSessions';
import { getGamesOfEvent } from './helpers/getGamesOfEvent';
import { RoundOutcome } from 'tsclients/proto/atoms.pb';

export async function getBestDealer(event: EventEntity, repo: Repository) {
  const sessions = await getGamesOfEvent(event.id, repo);
  const rounds = await getRoundsOfSessions(
    sessions.map((s) => s.id),
    repo
  );

  const bestDealerWonMapCount = new Map();

  for (const session of sessions) {
    const sessionPlayersOrdered = [...session.players]
      .filter((p) => p.playerId !== GHOST_PLAYER_ID)
      .sort((p1, p2) => p1.order - p2.order);

    for (const round of rounds[session.id]) {
      const currentDealerId =
        sessionPlayersOrdered[(round.round - 1) % sessionPlayersOrdered.length].playerId;

      const dealerWon =
        (round.outcome === RoundOutcome.ROUND_OUTCOME_RON ||
          round.outcome === RoundOutcome.ROUND_OUTCOME_TSUMO ||
          round.outcome === RoundOutcome.ROUND_OUTCOME_MULTIRON) &&
        round.hands.map((h) => h.winnerId).includes(currentDealerId);

      if (dealerWon) {
        bestDealerWonMapCount.set(
          currentDealerId,
          (bestDealerWonMapCount.get(currentDealerId) ?? 0) + 1
        );
      }
    }
  }

  const bestDealerWonMapCountSorted = [...bestDealerWonMapCount.entries()].sort(
    (a, b) => b[1] - a[1]
  );
  const bestDealerWonCount = bestDealerWonMapCountSorted[0]?.[1] ?? 0;
  const playerIds = new Set<number>();
  for (const [playerId, count] of bestDealerWonMapCountSorted) {
    if (count === bestDealerWonCount) {
      playerIds.add(playerId);
    } else {
      break;
    }
  }

  return { bestWinCount: bestDealerWonCount, playerIds: Array.from(playerIds) };
}
