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

import { Repository } from '../../services/Repository';
import { EventEntity } from '../../entities/Event.entity';
import { getRoundsOfSessions } from './helpers/getRoundsOfSessions';
import { getGamesOfEvent } from './helpers/getGamesOfEvent';
import { RoundOutcome } from 'tsclients/proto/atoms.pb';

export async function getBestTsumoistInSingleSession(event: EventEntity, repo: Repository) {
  const sessions = await getGamesOfEvent(event.id, repo);
  const rounds = await getRoundsOfSessions(
    sessions.map((s) => s.id),
    repo
  );

  const bestTsumoCounts = new Map<number, number>();
  const gamesByPlayer: Record<number, string[]> = {};

  for (const session of sessions) {
    const tsumoCount = new Map<number, number>();
    for (const round of rounds[session.id]) {
      if (round.outcome !== RoundOutcome.ROUND_OUTCOME_TSUMO) {
        continue;
      }

      if (!tsumoCount.has(round.hands[0].winnerId!)) {
        tsumoCount.set(round.hands[0].winnerId!, 1);
      } else {
        tsumoCount.set(round.hands[0].winnerId!, tsumoCount.get(round.hands[0].winnerId!)! + 1);
      }
    }

    for (const [playerId, count] of tsumoCount.entries()) {
      if (!bestTsumoCounts.has(playerId) || count > bestTsumoCounts.get(playerId)!) {
        bestTsumoCounts.set(playerId, count);
        gamesByPlayer[playerId] = [];
      }
      if (count === bestTsumoCounts.get(playerId) && session.representationalHash) {
        gamesByPlayer[playerId].push(session.representationalHash);
      }
    }
  }

  const bestTsumoCountsSorted = [...bestTsumoCounts.entries()].sort((a, b) => b[1] - a[1]);
  const bestTsumoCount = bestTsumoCountsSorted[0]?.[1] ?? 0;
  const playerIds = new Set<number>();
  for (const [playerId, count] of bestTsumoCountsSorted) {
    if (count === bestTsumoCount) {
      playerIds.add(playerId);
    } else {
      break;
    }
  }

  return {
    tsumo: bestTsumoCount,
    playerIds: Array.from(playerIds),
    gamesByPlayer: Object.fromEntries([...playerIds].map((id) => [id, gamesByPlayer[id]])),
  };
}
