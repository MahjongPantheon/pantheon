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
import { Yaku } from '../../helpers/yaku';

export async function getDovakin(event: EventEntity, repo: Repository) {
  const sessions = await getGamesOfEvent(event.id, repo);
  const rounds = await getRoundsOfSessions(
    sessions.map((s) => s.id),
    repo
  );

  const yakuhaiCounts = new Map<number, number>();

  for (const session of sessions) {
    for (const round of rounds[session.id]) {
      if (
        round.outcome !== RoundOutcome.ROUND_OUTCOME_RON &&
        round.outcome !== RoundOutcome.ROUND_OUTCOME_MULTIRON &&
        round.outcome !== RoundOutcome.ROUND_OUTCOME_TSUMO
      ) {
        continue;
      }

      for (const hand of round.hands) {
        if (!yakuhaiCounts.has(hand.winnerId!)) {
          yakuhaiCounts.set(hand.winnerId!, 0);
        }
        for (const yaku of hand.yaku ?? []) {
          switch (yaku) {
            case Yaku.EAST_SEAT_WIND:
            case Yaku.EAST_ROUND_WIND:
            case Yaku.SOUTH_SEAT_WIND:
            case Yaku.SOUTH_ROUND_WIND:
            case Yaku.WEST_SEAT_WIND:
            case Yaku.WEST_ROUND_WIND:
            case Yaku.NORTH_SEAT_WIND:
            case Yaku.NORTH_ROUND_WIND:
            case Yaku.RED_DRAGON:
            case Yaku.GREEN_DRAGON:
            case Yaku.WHITE_DRAGON:
            case Yaku.YAKUHAI1:
              yakuhaiCounts.set(hand.winnerId!, yakuhaiCounts.get(hand.winnerId!)! + 1);
              break;
            case Yaku.YAKUHAI2:
              yakuhaiCounts.set(hand.winnerId!, yakuhaiCounts.get(hand.winnerId!)! + 2);
              break;
            case Yaku.YAKUHAI3:
              yakuhaiCounts.set(hand.winnerId!, yakuhaiCounts.get(hand.winnerId!)! + 3);
              break;
            case Yaku.YAKUHAI4:
              yakuhaiCounts.set(hand.winnerId!, yakuhaiCounts.get(hand.winnerId!)! + 4);
              break;
            default:
          }
        }
      }
    }
  }

  const bestCountsSorted = [...yakuhaiCounts.entries()].sort((a, b) => b[1] - a[1]);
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
