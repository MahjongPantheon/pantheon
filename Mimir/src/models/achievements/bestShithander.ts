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

import { RoundOutcome } from 'tsclients/proto/atoms.pb';
import { EventEntity } from '../../entities/Event.entity';
import { Repository } from '../../services/Repository';
import { getGamesOfEvent } from './helpers/getGamesOfEvent';
import { getRoundsOfSessions } from './helpers/getRoundsOfSessions';

export async function getBestShithander(event: EventEntity, repo: Repository) {
  const sessions = await getGamesOfEvent(event.id, repo);
  const rounds = await getRoundsOfSessions(
    sessions.map((s) => s.id),
    repo
  );

  const ids: Record<number, number> = {};
  for (const session of sessions) {
    for (const round of rounds[session.id]) {
      if (
        round.outcome === RoundOutcome.ROUND_OUTCOME_RON ||
        round.outcome === RoundOutcome.ROUND_OUTCOME_TSUMO ||
        round.outcome === RoundOutcome.ROUND_OUTCOME_MULTIRON
      ) {
        for (const hand of round.hands) {
          if (hand.han === 1 && hand.fu === 30 && !hand.dora) {
            ids[hand.winnerId!] ??= 0;
            ids[hand.winnerId!] += 1;
          }
        }
      }
    }
  }

  const sorted = Object.entries(ids).sort((a, b) => b[1] - a[1]);
  const max = sorted[0]?.[1] ?? 0;
  const best = new Set<number>();
  for (const [id, count] of sorted) {
    if (count === max) {
      best.add(+id);
    } else {
      break;
    }
  }

  return {
    handsCount: max,
    playerIds: Array.from(best),
  };
}
