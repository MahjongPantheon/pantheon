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

export async function getCatchThemAll(event: EventEntity, repo: Repository) {
  const sessions = await getGamesOfEvent(event.id, repo);
  const rounds = await getRoundsOfSessions(
    sessions.map((s) => s.id),
    repo
  );

  const yakuCollected = new Map<number, Set<number>>();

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
        if (!yakuCollected.has(hand.winnerId!)) {
          yakuCollected.set(hand.winnerId!, new Set());
        }
        const yakuList = (hand.yaku ?? []).map((y) => {
          if (y === Yaku.YAKUHAI2 || y === Yaku.YAKUHAI3 || y === Yaku.YAKUHAI4) {
            return Yaku.YAKUHAI1; // Legacy aggregate yakuhai share one entry; individual awards stay distinct.
          }
          return y;
        });
        yakuCollected.set(
          hand.winnerId!,
          yakuCollected.get(hand.winnerId!)!.union(new Set(yakuList))
        );
      }
    }
  }

  const bestCountsSorted = [...yakuCollected.entries()].sort((a, b) => b[1].size - a[1].size);
  const bestCount = bestCountsSorted[0]?.[1].size ?? 0;
  const playerIds = new Set<number>();
  for (const [playerId, yakuList] of bestCountsSorted) {
    if (yakuList.size === bestCount) {
      playerIds.add(playerId);
    } else {
      break;
    }
  }

  return { count: bestCount, playerIds: Array.from(playerIds) };
}
