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

export async function getDieHard(event: EventEntity, repo: Repository) {
  const sessions = await getGamesOfEvent(event.id, repo);
  const rounds = await getRoundsOfSessions(
    sessions.map((s) => s.id),
    repo
  );

  const throwCounts = new Map<number, number>();

  for (const session of sessions) {
    for (const p of session.players) {
      if (p.playerId === GHOST_PLAYER_ID) continue;
      if (!throwCounts.has(p.playerId)) {
        throwCounts.set(p.playerId, 0);
      }
    }

    for (const round of rounds[session.id]) {
      if (
        round.outcome !== RoundOutcome.ROUND_OUTCOME_RON &&
        round.outcome !== RoundOutcome.ROUND_OUTCOME_MULTIRON
      ) {
        continue;
      }

      for (const hand of round.hands) {
        throwCounts.set(hand.loserId!, throwCounts.get(hand.loserId!)! + 1);
      }
    }
  }

  const bestCountsSorted = [...throwCounts.entries()].sort((a, b) => a[1] - b[1]);
  const bestCount = bestCountsSorted[0]?.[1] ?? 0;
  const playerIds = new Set<number>();
  for (const [playerId, count] of bestCountsSorted) {
    if (count === bestCount) {
      playerIds.add(playerId);
    } else {
      break;
    }
  }

  return { count: bestCount, playerIds: Array.from(playerIds) };
}
