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

import { TransactionPropagation } from '@mikro-orm/core';
import {
  PlayersGetAllRoundsResponse,
  PlayersGetLastRoundByHashResponse,
  PlayersGetLastRoundPayload,
  PlayersGetLastRoundResponse,
} from 'tsclients/proto/mimir.pb.js';
import { Model } from './Model.js';
import { GenericSessionPayload } from 'tsclients/proto/atoms.pb.js';
import { SessionModel } from './SessionModel.js';
import { SessionEntity } from '../entities/Session.entity.js';
import { RoundModel } from './RoundModel.js';
import { SessionState } from '../helpers/SessionState.js';
import { formatRound } from '../helpers/formatters.js';
import { toPaymentLog } from '../helpers/PointsCalc.js';

export class PlayerInSessionModel extends Model {
  async getLastRound(input: PlayersGetLastRoundPayload): Promise<PlayersGetLastRoundResponse> {
    return this.repo.em.transactional(
      async () => {
        const sessionModel = this.getModel(SessionModel);
        const sessions = await sessionModel.findLastByPlayerAndEvent(input.playerId, input.eventId);
        await this.repo.em.populate(sessions, ['event']);
        if (sessions.length === 0) {
          throw new Error(
            `Session not found for player ${input.playerId} and event ${input.eventId}`
          );
        }

        return this._getLastRoundCommon(sessions[0]);
      },
      { propagation: TransactionPropagation.REQUIRED }
    );
  }

  async getLastRoundByHash(
    input: GenericSessionPayload
  ): Promise<PlayersGetLastRoundByHashResponse> {
    return this.repo.em.transactional(
      async () => {
        const sessionModel = this.getModel(SessionModel);
        const sessions = await sessionModel.findByRepresentationalHash(
          [input.sessionHash],
          ['event']
        );
        if (sessions.length === 0) {
          throw new Error(`Session not found for hash ${input.sessionHash}`);
        }

        return this._getLastRoundCommon(sessions[0]);
      },
      { propagation: TransactionPropagation.REQUIRED }
    );
  }

  async _getLastRoundCommon(session: SessionEntity): Promise<PlayersGetLastRoundResponse> {
    const roundModel = this.getModel(RoundModel);
    const rounds = await roundModel.findBySessionIds([session.id]);
    if (rounds.length === 0) {
      throw new Error(`Round not found for session ${session.id}`);
    }
    const lastRound = rounds.reduce((prev, curr) => (prev.id > curr.id ? prev : curr));
    const sessionState = new SessionState(
      session.event.ruleset,
      session.intermediateResults?.playerIds ?? [],
      session.intermediateResults
    );
    const lastSessionState = new SessionState(
      session.event.ruleset,
      lastRound.lastSessionState?.playerIds ?? [],
      lastRound.lastSessionState
    );

    const paymentsInfo = roundModel.getRoundPaymentsInfo(session.event, session, lastRound);
    const currentScores = sessionState.getScores();
    const previousScores = lastSessionState.getScores();
    const chombo = sessionState.getChombo();
    const lastChombo = lastSessionState.getChombo();
    const scoresDelta: Record<number, number> = {};
    for (const playerId of Object.keys(currentScores)) {
      scoresDelta[+playerId] = currentScores[+playerId] - previousScores[+playerId];
    }

    return {
      round: {
        sessionHash: session.representationalHash ?? '',
        dealer: lastSessionState.getCurrentDealer(),
        roundIndex: lastRound.round,
        riichi: lastSessionState.getRiichiBets(),
        honba: lastSessionState.getHonba(),
        riichiIds: lastRound.riichi ?? [],
        scores: Object.keys(currentScores).map((playerId) => ({
          playerId: +playerId,
          score: currentScores[+playerId],
          chomboCount: chombo[+playerId] ?? 0,
        })),
        scoresDelta: Object.keys(scoresDelta).map((playerId) => ({
          playerId: +playerId,
          score: scoresDelta[+playerId],
          chomboCount: (chombo[+playerId] ?? 0) - (lastChombo[+playerId] ?? 0),
        })),
        payments: toPaymentLog(paymentsInfo),
        round: formatRound(lastRound, lastSessionState.state),
        outcome: lastRound.outcome,
      },
    };
  }

  async getAllRounds(input: GenericSessionPayload): Promise<PlayersGetAllRoundsResponse> {
    return this.repo.em.transactional(
      async () => {
        const sessionModel = this.getModel(SessionModel);
        const sessions = await sessionModel.findByRepresentationalHash(
          [input.sessionHash],
          ['event']
        );
        if (sessions.length === 0) {
          throw new Error(`Session not found for hash ${input.sessionHash}`);
        }

        return this._getAllRounds(sessions[0]);
      },
      { propagation: TransactionPropagation.REQUIRED }
    );
  }

  async _getAllRounds(session: SessionEntity): Promise<PlayersGetAllRoundsResponse> {
    const roundModel = this.getModel(RoundModel);
    const rounds = await roundModel.findBySessionIds([session.id]);

    if (rounds.length === 0) {
      throw new Error(`Round not found for session ${session.id}`);
    }

    let sessionState = new SessionState(
      session.event.ruleset,
      session.intermediateResults?.playerIds ?? [],
      session.intermediateResults
    );

    const results = [];
    rounds.reverse(); // go backwards so currentState is set properly in the beginning

    for (const round of rounds) {
      const lastSessionState = new SessionState(
        session.event.ruleset,
        round.lastSessionState?.playerIds ?? [],
        round.lastSessionState
      );

      const paymentsInfo = roundModel.getRoundPaymentsInfo(session.event, session, round);
      const currentScores = sessionState.getScores();
      const previousScores = lastSessionState.getScores();
      const chombo = sessionState.getChombo();
      const lastChombo = lastSessionState.getChombo();
      const scoresDelta: Record<number, number> = {};
      for (const playerId of Object.keys(currentScores)) {
        scoresDelta[+playerId] = currentScores[+playerId] - previousScores[+playerId];
      }

      results.push({
        sessionHash: session.representationalHash ?? '',
        dealer: lastSessionState.getCurrentDealer(),
        roundIndex: round.round,
        riichi: lastSessionState.getRiichiBets(),
        honba: lastSessionState.getHonba(),
        riichiIds: round.riichi ?? [],
        scores: Object.keys(currentScores).map((playerId) => ({
          playerId: +playerId,
          score: currentScores[+playerId],
          chomboCount: chombo[+playerId] ?? 0,
        })),
        scoresDelta: Object.keys(scoresDelta).map((playerId) => ({
          playerId: +playerId,
          score: scoresDelta[+playerId],
          chomboCount: (chombo[+playerId] ?? 0) - (lastChombo[+playerId] ?? 0),
        })),
        payments: toPaymentLog(paymentsInfo),
        round: formatRound(round, lastSessionState.state),
        outcome: round.outcome,
      });

      sessionState = lastSessionState;
    }

    return { rounds: results.reverse() };
  }

  async getPlayersSeatingInEvent(
    eventId: number,
    limit?: number
  ): Promise<
    {
      player_id: number;
      order: number;
      session_id: number;
      table_index: number;
    }[]
  > {
    const query = this.repo.em
      .getKysely<any>()
      .selectFrom('session_players')
      .leftJoin('session', 'session.id', 'session_players.session_id')
      .select([
        'session_players.player_id',
        'session_players.order',
        'session_players.session_id',
        'session.table_index',
      ])
      .where('session.event_id', '=', eventId)
      .orderBy('session.id', 'desc')
      .orderBy('session_players.order', 'asc');

    return (limit ? query.limit(limit) : query).execute();
  }
}
