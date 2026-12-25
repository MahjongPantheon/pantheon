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
  LockMode,
  TransactionPropagation,
  UniqueConstraintViolationException,
} from '@mikro-orm/core';
import { PlatformType, SessionStatus } from 'tsclients/proto/atoms.pb.js';
import type {
  PantheonEventConfigPayload,
  PantheonSessionPayload,
} from 'tsclients/proto/mimir.pb.js';
import { Model } from './Model.js';
import { OnlineSessionModel } from './OnlineSessionModel.js';
import { SessionState } from '../helpers/SessionState.js';
import { EventEntity } from '../entities/Event.entity.js';
import { EventRegisteredPlayersEntity } from '../entities/EventRegisteredPlayers.entity.js';
import { SessionEntity } from '../entities/Session.entity.js';
import { RoundEntity } from '../entities/Round.entity.js';
import { PantheonSessionHistoryEntity } from '../entities/PantheonSessionHistory.entity.js';
import { PantheonTournamentEntity } from '../entities/PantheonTournament.entity.js';
import { isOnlineTournament } from '../../../Common/pantheonTournament.js';

/** Njord is the authority for the played score; Mimir owns ratings and statistical history. */
export class PantheonSessionModel extends Model {
  private requireInternal() {
    if (!this.repo.meta.isInternalQuery) throw new Error('Internal query required');
  }

  private async eventForPlayers(
    data: PantheonEventConfigPayload,
    allowFinished = false,
    lobbyOnly = false
  ) {
    const event = await this.repo.em.findOne(
      EventEntity,
      { id: data.eventId },
      allowFinished ? { lockMode: LockMode.PESSIMISTIC_WRITE, refresh: true } : {}
    );
    if (!event?.isOnline || event.onlinePlatform !== PlatformType.PLATFORM_TYPE_PANTHEON)
      throw new Error('Not a Pantheon online event');
    if (!allowFinished && event.finished) throw new Error('Event is finished');
    if (event.ruleset.rules.withSanma) throw new Error('Njord currently requires four players');
    if (!data.playerIds.length || data.playerIds.some((id) => !Number.isSafeInteger(id) || id <= 0))
      throw new Error('Registered human players required');
    if (new Set(data.playerIds).size !== data.playerIds.length)
      throw new Error('Duplicate players');
    // Completed sessions were authorized at seating time; later unregistration must not lose results.
    if (allowFinished) return event;
    if (
      lobbyOnly &&
      data.playerIds.length === 1 &&
      event.freeParticipation &&
      isOnlineTournament(event)
    )
      return event;
    const registrations = await this.repo.em.findAll(EventRegisteredPlayersEntity, {
      where: { event: event.id, playerId: data.playerIds },
    });
    if (registrations.length !== data.playerIds.length) throw new Error('Player is not registered');
    return event;
  }

  async getConfig(data: PantheonEventConfigPayload) {
    this.requireInternal();
    const event = await this.eventForPlayers(data, false, !!data.lobbyOnly);
    return { ruleset: event.ruleset.rules, spectatorDelaySeconds: event.spectatorDelaySeconds };
  }

  async record(data: PantheonSessionPayload) {
    this.requireInternal();
    if (
      !/^[0-9a-f-]{36}$/i.test(data.matchId) ||
      data.playerIds.length !== 4 ||
      !data.rounds.length
    )
      throw new Error('Invalid completed session');
    const history: unknown = JSON.parse(data.history);
    if (!history || typeof history !== 'object' || !('version' in history) || history.version !== 1)
      throw new Error('Unsupported session history');
    const replayHash = `pantheon:${data.matchId}`;
    const existing = () => this.repo.em.findOne(SessionEntity, { event: data.eventId, replayHash });
    const previous = await existing();
    if (previous) return { sessionHash: previous.representationalHash! };
    try {
      return await this.repo.em.transactional(
        async () => {
          // Games already in progress may finish after an organizer closes the event.
          const event = await this.eventForPlayers(data, true);
          // Serialize ratings/history for simultaneous games in the same event.
          const duplicate = await existing();
          if (duplicate) return { sessionHash: duplicate.representationalHash! };
          const tournament = isOnlineTournament(event)
            ? await this.repo.em.findOneOrFail(PantheonTournamentEntity, { event: event.id })
            : undefined;
          const table = tournament?.tables.find((t) => t.matchId === data.matchId);
          if (
            tournament &&
            (!table ||
              tournament.phase !== 'running' ||
              JSON.stringify(table.playerIds) !== JSON.stringify(data.playerIds))
          )
            throw new Error('Game does not match the active tournament seating');
          const session = table
            ? await this.repo.em.findOneOrFail(SessionEntity, table.sessionId)
            : new SessionEntity();
          session.event = event;
          session.startDate = this.timestamp(data.startedAt);
          session.endDate = this.timestamp(data.finishedAt);
          const state = new SessionState(event.ruleset, data.playerIds);
          if (table) state.setReplacements(session.intermediateResults?.replacements ?? {});
          const startingPoints = data.startingPoints || event.ruleset.rules.startPoints;
          if (
            !Number.isSafeInteger(startingPoints) ||
            startingPoints <= 0 ||
            startingPoints % 100 !== 0
          )
            throw new Error('Invalid starting points');
          state.state.scores = Object.fromEntries(data.playerIds.map((id) => [id, startingPoints]));
          const rounds: RoundEntity[] = [];
          for (const played of data.rounds) {
            const outcome = played.outcome;
            if (!outcome) throw new Error('Round outcome required');
            const scoresBefore = this.checkScores(data.playerIds, played.scoresBefore);
            const scoresAfter = this.checkScores(data.playerIds, played.scoresAfter);
            if (
              ![played.riichiBefore, played.riichiAfter].every(
                (value) => Number.isSafeInteger(value) && value >= 0
              )
            )
              throw new Error('Invalid riichi pool');
            if (
              Object.values(scoresBefore).reduce(
                (sum, score) => sum + score,
                played.riichiBefore * 1000
              ) !==
              Object.values(scoresAfter).reduce(
                (sum, score) => sum + score,
                played.riichiAfter * 1000
              )
            )
              throw new Error('Session points are not conserved');
            if (data.playerIds.some((id) => state.state.scores[id] !== scoresBefore[id]))
              throw new Error('Discontinuous session scores');
            const metadata =
              outcome.ron ??
              outcome.tsumo ??
              outcome.multiron ??
              outcome.draw ??
              outcome.abort ??
              outcome.nagashi;
            if (!metadata) throw new Error('Unsupported online outcome');
            state.state.round = metadata.roundIndex;
            state.state.honba = metadata.honba;
            state.state.riichiBets = played.riichiBefore;
            const round = RoundEntity.fromMessage(session, event, outcome, state.state.clone());
            round.hands.forEach((hand) => {
              hand.round = round;
            });
            round.endDate = session.endDate;
            rounds.push(round);
            state.state.scores = scoresAfter;
            state.state.riichiBets = played.riichiAfter;
            state.state.lastOutcome = round.outcome;
          }
          session.intermediateResults = state.state;
          const result = await this.getModel(OnlineSessionModel).storeParsedSession(
            event,
            session,
            rounds,
            replayHash,
            data.replayLink,
            PlatformType.PLATFORM_TYPE_PANTHEON,
            !!table
          );
          const archive = new PantheonSessionHistoryEntity();
          archive.session = session;
          archive.history = data.history;
          this.repo.em.persist(archive);
          if (tournament) {
            await this.repo.em.flush();
            const sessions = await this.repo.em.findAll(SessionEntity, {
              where: { id: tournament.tables.map((t) => t.sessionId) },
            });
            if (sessions.every((s) => s.status === SessionStatus.SESSION_STATUS_FINISHED)) {
              tournament.phase = 'finished';
              this.repo.em.persist(tournament);
            }
          }
          return { sessionHash: result.game.sessionHash };
        },
        { propagation: TransactionPropagation.REQUIRED }
      );
    } catch (error) {
      if (!(error instanceof UniqueConstraintViolationException)) throw error;
      // Another worker may have delivered the same durable completion concurrently.
      this.repo.em.clear();
      const duplicate = await existing();
      if (!duplicate) throw error;
      return { sessionHash: duplicate.representationalHash! };
    }
  }

  async getHistory(sessionHash: string) {
    const session = await this.repo.em.findOne(SessionEntity, {
      representationalHash: sessionHash,
    });
    if (!session || session.status !== SessionStatus.SESSION_STATUS_FINISHED)
      throw new Error('Completed session not found');
    // Full closed-hand histories are available only to participants and internal services.
    if (!this.repo.meta.isInternalQuery) {
      const id = this.repo.meta.personId;
      const auth =
        id &&
        this.repo.meta.authToken &&
        (await this.repo.frey.QuickAuthorize({
          personId: id,
          authToken: this.repo.meta.authToken,
        }));
      if (!auth || !auth.authSuccess || !session.intermediateResults?.playerIds.includes(id))
        throw new Error('Session participant required');
    }
    const archive = await this.repo.em.findOne(PantheonSessionHistoryEntity, {
      session: session.id,
    });
    if (!archive) throw new Error('Session history not found');
    return { history: archive.history };
  }

  private checkScores(players: number[], scores: Record<string, number | undefined>) {
    // Protobuf omits a map entry's scalar value when it is zero. The generated
    // decoder retains its key with an undefined value; an absent player is invalid.
    const score = (id: number) => scores[id] ?? 0;
    if (
      Object.keys(scores).length !== 4 ||
      players.some((id) => !Object.hasOwn(scores, id) || !Number.isSafeInteger(score(id)))
    )
      throw new Error('Invalid session scores');
    return Object.fromEntries(players.map((id) => [id, score(id)]));
  }

  private timestamp(value: string) {
    const date = new Date(value);
    if (!Number.isFinite(date.getTime())) throw new Error('Invalid session timestamp');
    return date.toISOString();
  }
}
