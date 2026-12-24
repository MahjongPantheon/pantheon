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

import {
  GameResult,
  PersonEx,
  PlatformType,
  RoundOutcome,
  Round as RoundResult,
} from 'tsclients/proto/atoms.pb.js';
import { base64decode } from './crypto.js';
import { SessionEntity } from '../entities/Session.entity.js';
import { SessionResultsEntity } from '../entities/SessionResults.entity.js';
import { RoundEntity } from '../entities/Round.entity.js';
import { SessionStateEntity } from '../entities/SessionState.entity.js';
import { EventEntity } from '../entities/Event.entity.js';
import moment from 'moment-timezone';

export function formatGameResult(
  session: SessionEntity,
  sessionPlatform: PlatformType,
  players: PersonEx[],
  results: SessionResultsEntity[],
  rounds: RoundEntity[],
  event: EventEntity
): GameResult {
  return {
    sessionHash: session.representationalHash!,
    date: session.endDate
      ? moment.utc(session.endDate).tz(event.timezone).format('YYYY-MM-DD HH:mm:ss')
      : undefined,
    replayLink: makeReplayLink(session.replayHash ?? null, sessionPlatform, session.origLink),
    players,
    finalResults: results.map((result) => ({
      playerId: result.playerId,
      score: result.score,
      ratingDelta: result.ratingDelta,
      place: result.place,
    })),
    rounds: rounds.map((round: RoundEntity) =>
      formatRound(round, round.lastSessionState ?? session.intermediateResults!)
    ),
  };
}

export function formatRound(round: RoundEntity, sessionState: SessionStateEntity): RoundResult {
  switch (round.outcome) {
    case RoundOutcome.ROUND_OUTCOME_MULTIRON:
      return {
        multiron: {
          roundIndex: round.round,
          honba: sessionState.honba,
          loserId: round.hands[0].loserId!,
          multiRon: round.hands.length,
          riichiBets: round.riichi!,
          wins: round.hands.map((r) => ({
            winnerId: r.winnerId!,
            paoPlayerId: r.paoPlayerId!,
            han: r.han!,
            fu: r.fu!,
            yaku: r.yaku!,
            dora: r.dora ?? 0,
            uradora: r.uradora ?? 0,
            kandora: r.kandora ?? 0,
            kanuradora: r.kanuradora ?? 0,
            openHand: r.openHand!,
          })),
        },
      };
    case RoundOutcome.ROUND_OUTCOME_RON:
      return {
        ron: {
          roundIndex: round.round,
          honba: sessionState.honba,
          winnerId: round.hands[0].winnerId!,
          loserId: round.hands[0].loserId!,
          paoPlayerId: round.hands[0].paoPlayerId!,
          han: round.hands[0].han!,
          fu: round.hands[0].fu!,
          yaku: round.hands[0].yaku!,
          riichiBets: round.riichi!,
          dora: round.hands[0].dora ?? 0,
          uradora: round.hands[0].uradora ?? 0,
          kandora: round.hands[0].kandora ?? 0,
          kanuradora: round.hands[0].kanuradora ?? 0,
          openHand: round.hands[0].openHand!,
        },
      };
    case RoundOutcome.ROUND_OUTCOME_TSUMO:
      return {
        tsumo: {
          roundIndex: round.round,
          honba: sessionState.honba,
          winnerId: round.hands[0].winnerId!,
          paoPlayerId: round.hands[0].paoPlayerId!,
          han: round.hands[0].han!,
          fu: round.hands[0].fu!,
          yaku: round.hands[0].yaku!,
          riichiBets: round.riichi!,
          dora: round.hands[0].dora ?? 0,
          uradora: round.hands[0].uradora ?? 0,
          kandora: round.hands[0].kandora ?? 0,
          kanuradora: round.hands[0].kanuradora ?? 0,
          openHand: round.hands[0].openHand!,
        },
      };
    case RoundOutcome.ROUND_OUTCOME_DRAW:
      return {
        draw: {
          roundIndex: round.round,
          honba: sessionState.honba,
          riichiBets: round.riichi!,
          tempai: round.hands[0].tempai!,
        },
      };
    case RoundOutcome.ROUND_OUTCOME_ABORT:
      return {
        abort: {
          roundIndex: round.round,
          honba: sessionState.honba,
          riichiBets: round.riichi!,
        },
      };
    case RoundOutcome.ROUND_OUTCOME_CHOMBO:
      return {
        chombo: {
          roundIndex: round.round,
          honba: sessionState.honba,
          loserIds: round.hands.map((hand) => hand.loserId!),
        },
      };
    case RoundOutcome.ROUND_OUTCOME_NAGASHI:
      return {
        nagashi: {
          roundIndex: round.round,
          honba: sessionState.honba,
          riichiBets: round.riichi!,
          tempai: round.hands[0].tempai!,
          nagashi: round.hands[0].nagashi!,
        },
      };
    case RoundOutcome.ROUND_OUTCOME_UNSPECIFIED:
    default:
      throw new Error('Wrong outcome detected');
  }
}

export function makeReplayLink(hash: string | null, platform: PlatformType, origLink?: string) {
  if (
    platform === PlatformType.PLATFORM_TYPE_RONIN ||
    platform === PlatformType.PLATFORM_TYPE_PANTHEON
  ) {
    return origLink ?? '';
  }

  if (!hash) {
    return '';
  }

  if (platform === PlatformType.PLATFORM_TYPE_TENHOUNET) {
    return base64decode('aHR0cDovL3RlbmhvdS5uZXQv') + '0/?log=' + hash;
  }

  if (platform === PlatformType.PLATFORM_TYPE_MAHJONGSOUL) {
    return base64decode('aHR0cHM6Ly9tYWhqb25nc291bC5nYW1lLnlvLXN0YXIuY29t') + '/?paipu=' + hash;
  }

  return '';
}
