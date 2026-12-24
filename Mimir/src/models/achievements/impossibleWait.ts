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
import { PointsCalc } from '../../helpers/PointsCalc';

export async function getImpossibleWait(event: EventEntity, repo: Repository) {
  const sessions = await getGamesOfEvent(event.id, repo);
  const rounds = await getRoundsOfSessions(
    sessions.map((s) => s.id),
    repo
  );

  const throwAmounts: {
    playerId: number;
    sessionHash?: string;
    amount: number;
    hand: { han: number; fu?: number };
  }[] = [];

  for (const session of sessions) {
    const sessionPlayersOrdered = [...session.players]
      .filter((p) => p.playerId !== GHOST_PLAYER_ID)
      .sort((p1, p2) => p1.order - p2.order);
    for (const round of rounds[session.id]) {
      if (
        round.outcome !== RoundOutcome.ROUND_OUTCOME_RON &&
        round.outcome !== RoundOutcome.ROUND_OUTCOME_MULTIRON
      ) {
        continue;
      }
      const currentDealerId =
        sessionPlayersOrdered[(round.round - 1) % sessionPlayersOrdered.length].playerId;

      for (const hand of round.hands) {
        if ((round.riichi ?? []).includes(hand.loserId!)) {
          continue;
        }
        const calc = new PointsCalc();
        calc.ron(
          event.ruleset.rules,
          hand.winnerId === currentDealerId,
          Object.fromEntries(sessionPlayersOrdered.map((p) => [p.playerId, 0])),
          hand.winnerId!,
          hand.loserId!,
          hand.han!,
          hand.fu!,
          [],
          0,
          0,
          null,
          null,
          0
        );
        const payment = calc.lastPaymentsInfo().direct[`${hand.winnerId!}<-${hand.loserId!}`];
        throwAmounts.push({
          playerId: hand.loserId!,
          sessionHash: session.representationalHash,
          amount: payment,
          hand: { han: hand.han!, fu: hand.fu },
        });
      }
    }
  }

  return throwAmounts.sort((a, b) => b.amount - a.amount).slice(0, 10);
}
