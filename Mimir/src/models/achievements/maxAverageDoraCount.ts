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

export async function getMaxAverageDoraCount(event: EventEntity, repo: Repository) {
  const sessions = await getGamesOfEvent(event.id, repo);
  const rounds = await getRoundsOfSessions(
    sessions.map((s) => s.id),
    repo
  );

  const doraStats = new Map<number, { total: number; handsWon: number }>();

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
        if (!doraStats.has(hand.winnerId!)) {
          doraStats.set(hand.winnerId!, { total: 0, handsWon: 0 });
        }
        doraStats.set(hand.winnerId!, {
          total: doraStats.get(hand.winnerId!)!.total + (hand.dora ?? 0),
          handsWon: doraStats.get(hand.winnerId!)!.handsWon + 1,
        });
      }
    }
  }

  const bestAveragesSorted = [...doraStats.entries()]
    .sort((a, b) => b[1].total / b[1].handsWon - a[1].total / a[1].handsWon)
    .slice(0, 5);
  return bestAveragesSorted.map(([playerId, { total, handsWon }]) => ({
    playerId,
    average: +(total / handsWon).toFixed(2),
  }));
}
