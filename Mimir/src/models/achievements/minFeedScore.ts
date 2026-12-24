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
import { getGamesOfEvent } from './helpers/getGamesOfEvent';
import { getRoundsOfSessions } from './helpers/getRoundsOfSessions';
import { RoundEntity } from '../../entities/Round.entity';
import { SessionState } from '../../helpers/SessionState';
import { EventEntity } from '../../entities/Event.entity';
import { addLoserPayment } from './helpers/addLoserPayment';

export async function getMinFeedScore(event: EventEntity, repo: Repository) {
  let payments: Map<number, { sum: number; count: number }> = new Map();
  const sessions = await getGamesOfEvent(event.id, repo);
  const rounds = await getRoundsOfSessions(
    sessions.map((s) => s.id),
    repo
  );

  for (const session of sessions) {
    let currentRound: null | RoundEntity = null;
    const playerIds = [...session.players]
      .sort((p1, p2) => p1.order - p2.order)
      .map((p) => p.playerId);

    for (const nextRound of rounds[session.id]) {
      if (currentRound === null) {
        currentRound = nextRound;
      } else {
        const nextSessionState = new SessionState(
          event.ruleset,
          playerIds,
          nextRound.lastSessionState
        );

        const currentSessionState = new SessionState(
          event.ruleset,
          playerIds,
          currentRound.lastSessionState
        );

        payments = addLoserPayment(currentRound, currentSessionState, nextSessionState, payments);
        currentRound = nextRound;
      }
    }

    if (currentRound) {
      const currentSessionState = new SessionState(
        event.ruleset,
        playerIds,
        currentRound.lastSessionState
      );

      const nextSessionState = new SessionState(
        event.ruleset,
        playerIds,
        session.intermediateResults
      );

      payments = addLoserPayment(currentRound, currentSessionState, nextSessionState, payments);
    }
  }

  const feedScores: Array<{ playerId: number; score: number }> = [];
  payments.forEach((item, playerId) => {
    feedScores.push({ playerId, score: Math.abs(Math.round(item.sum / item.count)) });
  });
  const result = feedScores.sort((s1, s2) => s1.score - s2.score).slice(0, 5);

  return result;
}
