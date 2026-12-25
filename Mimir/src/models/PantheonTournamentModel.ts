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

import { TournamentChanges } from '../services/TournamentChanges.js';
import { randomUUID } from 'node:crypto';
import { LockMode, TransactionPropagation } from '@mikro-orm/core';
import {
  Player,
  PlatformType,
  SessionStatus,
  TournamentGamesStatus,
} from 'tsclients/proto/atoms.pb.js';
import {
  PantheonTournamentState,
  type PantheonTournamentPlayerPayload,
  type PantheonTournamentAdvancePayload,
  type PantheonTournamentDisconnectPayload,
} from 'tsclients/proto/mimir.pb.js';
import {
  BOT_REPLACEMENT_ID,
  isOnlineTournament,
  tournamentGraceMs,
} from '../../../Common/pantheonTournament.js';
import { Model } from './Model.js';
import { EventEntity } from '../entities/Event.entity.js';
import { PantheonTournamentEntity } from '../entities/PantheonTournament.entity.js';
import { EventRegisteredPlayersEntity } from '../entities/EventRegisteredPlayers.entity.js';
import { SessionEntity } from '../entities/Session.entity.js';
import { PlayerModel } from './PlayerModel.js';
import { EventRegistrationModel } from './EventRegistrationModel.js';

/** Durable seating/readiness barrier. Njord alone claims and runs the actual games. */
export class PantheonTournamentModel extends Model {
  private internal() {
    if (!this.repo.meta.isInternalQuery) throw new Error('Internal query required');
  }

  private async event(eventId: number, lock = false, allowFinished = false) {
    const event = await this.repo.em.findOneOrFail(
      EventEntity,
      eventId,
      lock ? { lockMode: LockMode.PESSIMISTIC_WRITE, refresh: true } : {}
    );
    if (!isOnlineTournament(event) || event.onlinePlatform !== PlatformType.PLATFORM_TYPE_PANTHEON)
      throw new Error('Not a Pantheon online tournament');
    if (event.finished && !allowFinished) throw new Error('Event is finished');
    return event;
  }

  private async state(event: EventEntity, run?: PantheonTournamentEntity | null) {
    const state = PantheonTournamentState.initialize({
      eventId: event.id,
      isTournament: true,
      phase: run?.phase ?? 'none',
    });
    if (!run) return state;
    const regs = await this.getModel(EventRegistrationModel).findByEventId([event.id]);
    const botIds = regs
      .filter((r) => r.replacementId === BOT_REPLACEMENT_ID)
      .map((r) => r.playerId);
    const finishedSessions = new Set(
      (
        await this.repo.em.find(
          SessionEntity,
          {
            id: { $in: run.tables.map((table) => table.sessionId) },
            status: SessionStatus.SESSION_STATUS_FINISHED,
          },
          { fields: ['id'] }
        )
      ).map((session) => session.id)
    );
    const tables =
      run.phase === 'seated' || run.phase === 'waiting'
        ? run.tables.map((table) => ({
            ...table,
            botPlayerIds: table.playerIds.filter((id) => botIds.includes(id)),
          }))
        : run.tables;
    const people = await this.getModel(PlayerModel).findById(tables.flatMap((t) => t.playerIds));
    return {
      ...state,
      seatingId: run.seatingId,
      readyDeadline: run.readyDeadline,
      tables: tables.map((table) => ({
        ...table,
        finished: finishedSessions.has(table.sessionId),
      })),
      readyPlayerIds: run.readyPlayers,
      dispatchOwner: run.dispatchOwner,
      players: people.map((p) =>
        Player.initialize({
          id: p.id,
          title: p.nickname?.length ? p.nickname : (p.title ?? 'NoName'),
          hasAvatar: p.hasAvatar,
          lastUpdate: p.lastUpdate,
        })
      ),
    };
  }

  async publishSeating(event: EventEntity, sessions: SessionEntity[]) {
    if (!isOnlineTournament(event)) return;
    await this.repo.em.flush();
    let run = await this.repo.em.findOne(PantheonTournamentEntity, { event: event.id });
    if (!run) {
      run = new PantheonTournamentEntity();
      run.event = event;
    }
    run.seatingId = randomUUID();
    run.phase = 'seated';
    run.readyPlayers = [];
    run.readyDeadline = 0;
    run.dispatchOwner = '';
    run.dispatchUntil = 0;
    run.startNotified = false;
    run.disconnectedPlayers = [];
    run.tables = sessions.map((s) => ({
      sessionId: s.id,
      tableIndex: s.tableIndex!,
      matchId: randomUUID(),
      playerIds: [...s.intermediateResults!.playerIds],
      botPlayerIds: [],
    }));
    event.gamesStatus = TournamentGamesStatus.TOURNAMENT_GAMES_STATUS_SEATING_READY;
    this.repo.em.persist([run, event]);
  }

  async reset(eventId: number) {
    const run = await this.repo.em.findOne(PantheonTournamentEntity, { event: eventId });
    if (!run) return;
    if (run.phase !== 'seated')
      throw new Error('Cannot reset a tournament after the ready check starts');
    this.repo.em.remove(run);
  }

  async start(eventId: number) {
    const event = await this.event(eventId, true);
    const run = await this.repo.em.findOneOrFail(
      PantheonTournamentEntity,
      { event: eventId },
      { refresh: true }
    );
    if (run.phase === 'waiting' || run.phase === 'running') return;
    if (run.phase !== 'seated') throw new Error('Generate seating first');
    run.phase = 'waiting';
    run.readyDeadline = Date.now() + tournamentGraceMs;
    event.gamesStatus = TournamentGamesStatus.TOURNAMENT_GAMES_STATUS_STARTED;
    this.repo.em.persist([run, event]);
  }

  async list() {
    this.internal();
    const runs = await this.repo.em.findAll(PantheonTournamentEntity, {
      where: { event: { finished: 0 } },
      populate: ['event'],
    });
    return { tournaments: await Promise.all(runs.map((run) => this.state(run.event, run))) };
  }

  async lobby(payload: PantheonTournamentPlayerPayload) {
    this.internal();
    const event = await this.repo.em.findOneOrFail(EventEntity, payload.eventId);
    if (!isOnlineTournament(event))
      return PantheonTournamentState.initialize({ eventId: event.id });
    const registered = await this.repo.em.findOne(EventRegisteredPlayersEntity, {
      event: event.id,
      playerId: payload.playerId,
    });
    if (event.finished) throw new Error('Event is finished');
    if (payload.playerId <= 0 || (!registered && !event.freeParticipation))
      throw new Error('Player is not registered');
    const run = await this.repo.em.findOne(PantheonTournamentEntity, { event: event.id });
    const state = await this.state(event, run);
    // Even an internal caller gets only this player's next table through the lobby RPC.
    state.tables = state.tables.filter((t) => t.playerIds.includes(payload.playerId));
    const ids = state.tables.flatMap((t) => t.playerIds);
    state.players = state.players.filter((p) => ids.includes(p.id));
    state.readyPlayerIds = state.readyPlayerIds.filter((id) => ids.includes(id));
    state.dispatchOwner = '';
    return state;
  }

  async ready(payload: PantheonTournamentPlayerPayload) {
    this.internal();
    await this.repo.em.transactional(
      async () => {
        const event = await this.event(payload.eventId, true);
        const run = await this.repo.em.findOneOrFail(
          PantheonTournamentEntity,
          { event: event.id },
          { refresh: true }
        );
        if (
          payload.seatingId !== run.seatingId ||
          !['seated', 'waiting'].includes(run.phase) ||
          (run.phase === 'waiting' && Date.now() >= run.readyDeadline)
        )
          throw new Error('This seating is no longer accepting ready confirmations');
        const reg = await this.repo.em.findOne(EventRegisteredPlayersEntity, {
          event: event.id,
          playerId: payload.playerId,
        });
        if (
          !reg ||
          reg.replacementId === BOT_REPLACEMENT_ID ||
          !run.tables.some((t) => t.playerIds.includes(payload.playerId))
        )
          throw new Error('Player has no human seat in this session');
        if (!run.readyPlayers.includes(payload.playerId))
          run.readyPlayers = [...run.readyPlayers, payload.playerId];
        this.repo.em.persist(run);
      },
      { propagation: TransactionPropagation.REQUIRED }
    );
    return this.lobby(payload);
  }

  async unready(payload: PantheonTournamentPlayerPayload) {
    this.internal();
    await this.repo.em.transactional(
      async () => {
        // Session startup takes this same lock before changing the phase to running.
        const event = await this.event(payload.eventId, true);
        const run = await this.repo.em.findOneOrFail(
          PantheonTournamentEntity,
          { event: event.id },
          { refresh: true }
        );
        if (payload.seatingId !== run.seatingId) throw new Error('Seating changed');
        if (run.phase === 'running' || run.phase === 'finished') return;
        if (!['seated', 'waiting'].includes(run.phase))
          throw new Error('This seating is no longer accepting ready confirmations');
        const reg = await this.repo.em.findOne(EventRegisteredPlayersEntity, {
          event: event.id,
          playerId: payload.playerId,
        });
        if (
          !reg ||
          reg.replacementId === BOT_REPLACEMENT_ID ||
          !run.tables.some((table) => table.playerIds.includes(payload.playerId))
        )
          throw new Error('Player has no human seat in this session');
        run.readyPlayers = run.readyPlayers.filter((id) => id !== payload.playerId);
        this.repo.em.persist(run);
      },
      { propagation: TransactionPropagation.REQUIRED }
    );
    // A lost race returns the running state instead of failing the player's launch.
    return this.lobby(payload);
  }

  async advance(payload: PantheonTournamentAdvancePayload) {
    this.internal();
    if (!/^[a-zA-Z0-9_-]{1,80}$/.test(payload.ownerId)) throw new Error('Worker owner ID required');
    return this.repo.em.transactional(
      async () => {
        const event = await this.event(payload.eventId, true);
        const run = await this.repo.em.findOneOrFail(
          PantheonTournamentEntity,
          { event: event.id },
          { refresh: true }
        );
        if (payload.seatingId !== run.seatingId) throw new Error('Seating changed');
        if (run.phase === 'waiting') {
          const regs = await this.getModel(EventRegistrationModel).findByEventId([event.id]);
          const ids = run.tables.flatMap((t) => t.playerIds);
          const missing = ids.filter(
            (id) =>
              !regs.some((r) => r.playerId === id && r.replacementId === BOT_REPLACEMENT_ID) &&
              (!run.readyPlayers.includes(id) || !payload.presentPlayerIds.includes(id))
          );
          if (!run.startNotified) {
            await this.repo.skirnir.messageSessionStartingSoon(missing, event.id);
            run.startNotified = true;
          }
          if (!missing.length || Date.now() >= run.readyDeadline) {
            for (const reg of regs) {
              if (missing.includes(reg.playerId)) {
                reg.replacementId = BOT_REPLACEMENT_ID;
                this.repo.em.persist(reg);
              }
            }
            const bots = regs
              .filter((r) => r.replacementId === BOT_REPLACEMENT_ID)
              .map((r) => r.playerId);
            run.tables = run.tables.map((t) => ({
              ...t,
              botPlayerIds: t.playerIds.filter((id) => bots.includes(id)),
            }));
            for (const table of run.tables) {
              const session = await this.repo.em.findOneOrFail(SessionEntity, table.sessionId);
              session.intermediateResults!.replacements = Object.fromEntries(
                table.botPlayerIds.map((id) => [id, BOT_REPLACEMENT_ID])
              );
              session.startDate = new Date().toISOString();
              this.repo.em.persist(session);
            }
            run.phase = 'running';
            run.dispatchOwner = payload.ownerId;
            run.dispatchUntil = Date.now() + 30_000;
          }
          this.repo.em.persist(run);
        }
        if (
          run.phase === 'running' &&
          (run.dispatchOwner === payload.ownerId || Date.now() >= run.dispatchUntil)
        ) {
          run.dispatchOwner = payload.ownerId;
          run.dispatchUntil = Date.now() + 30_000;
          this.repo.em.persist(run);
        }
        if (run.phase === 'running' && run.dispatchOwner === payload.ownerId) {
          for (const progress of payload.progress ?? []) {
            if (
              !Number.isSafeInteger(progress.roundIndex) ||
              progress.roundIndex < 1 ||
              !Number.isSafeInteger(progress.honbaCount) ||
              progress.honbaCount < 0
            )
              throw new Error('Invalid tournament progress');
            const table = run.tables.find((t) => t.matchId === progress.matchId);
            if (!table) throw new Error('Progress does not belong to this seating');
            const session = await this.repo.em.findOneOrFail(SessionEntity, table.sessionId, {
              refresh: true,
            });
            const current = session.intermediateResults;
            if (session.status !== SessionStatus.SESSION_STATUS_INPROGRESS || !current) continue;
            if (
              progress.roundIndex < current.round ||
              (progress.roundIndex === current.round && progress.honbaCount < current.honba)
            )
              continue;
            if (current.round !== progress.roundIndex || current.honba !== progress.honbaCount) {
              current.round = progress.roundIndex;
              current.honba = progress.honbaCount;
              this.repo.em.persist(session);
            }
          }
        }
        return this.state(event, run);
      },
      { propagation: TransactionPropagation.REQUIRED }
    );
  }

  async disconnected(payload: PantheonTournamentDisconnectPayload) {
    this.internal();
    return this.repo.em.transactional(
      async () => {
        const event = await this.event(payload.eventId, true, true);
        const run = await this.repo.em.findOne(
          PantheonTournamentEntity,
          { event: event.id },
          { refresh: true }
        );
        let table = run?.tables.find(
          (t) =>
            t.matchId === payload.matchId &&
            t.playerIds.includes(payload.playerId) &&
            !t.botPlayerIds.includes(payload.playerId)
        );
        if (!table) {
          const saved = await this.repo.em.findOne(SessionEntity, {
            event: event.id,
            replayHash: 'pantheon:' + payload.matchId,
          });
          if (
            !saved?.intermediateResults?.playerIds.includes(payload.playerId) ||
            saved.intermediateResults.replacements?.[payload.playerId] === BOT_REPLACEMENT_ID
          )
            throw new Error('Player does not belong to this game');
          table = {
            sessionId: saved.id,
            tableIndex: saved.tableIndex ?? 0,
            matchId: payload.matchId,
            playerIds: saved.intermediateResults.playerIds,
            botPlayerIds: [],
          };
        }
        const key = payload.matchId + ':' + payload.playerId;
        if (!run?.disconnectedPlayers.includes(key)) {
          await this.repo.skirnir.messagePlayerDisconnected(
            event.id,
            table.tableIndex,
            payload.playerId
          );
          if (run) {
            run.disconnectedPlayers = [...run.disconnectedPlayers, key];
            this.repo.em.persist(run);
          }
        }
        return { success: true };
      },
      { propagation: TransactionPropagation.REQUIRED }
    );
  }

  async registerLobbyPlayers(eventId: number) {
    return this.repo.em.transactional(
      async () => {
        const event = await this.event(eventId, true);
        if (!this.repo.meta.personId || !(await this.getModel(PlayerModel).isEventAdmin(eventId)))
          throw new Error('Event administrator required');
        if (!event.freeParticipation) throw new Error('Free participation is not enabled');
        if (await this.repo.em.count(SessionEntity, { event: eventId }))
          throw new Error('Register lobby players before generating seating');
        const { playerIds } = await new TournamentChanges(this.repo.config).onlinePlayers(eventId);
        const ids = [...new Set(playerIds)];
        if (ids.length > 10000 || ids.some((id) => !Number.isSafeInteger(id) || id <= 0))
          throw new Error('Invalid lobby player list');
        const existing = await this.getModel(EventRegistrationModel).findByEventId([eventId]);
        const registered = new Set(existing.map((reg) => reg.playerId));
        // Frey validates that these are actual enabled accounts; guests never appear in the snapshot.
        const people = ids.length ? await this.getModel(PlayerModel).findById(ids) : [];
        if (people.length !== ids.length) throw new Error('Lobby player accounts unavailable');
        for (const id of ids) {
          if (registered.has(id)) continue;
          await this.getModel(EventRegistrationModel).registerPlayer(eventId, id);
        }
        return { success: true };
      },
      { propagation: TransactionPropagation.REQUIRED }
    );
  }

  async addBots(eventId: number) {
    return this.repo.em.transactional(
      async () => {
        const event = await this.event(eventId, true);
        if (!this.repo.meta.personId || !(await this.getModel(PlayerModel).isEventAdmin(eventId)))
          throw new Error('Event administrator required');
        if (
          await this.repo.em.count(SessionEntity, {
            event: eventId,
            status: {
              $in: [
                SessionStatus.SESSION_STATUS_INPROGRESS,
                SessionStatus.SESSION_STATUS_PREFINISHED,
              ],
            },
          })
        )
          throw new Error('Finish or reset current seating first');
        const regs = await this.getModel(EventRegistrationModel).findByEventId([eventId]);
        const active = regs.filter((r) => !r.ignoreSeating);
        const needed = (4 - (active.length % 4)) % 4;
        const { personIds } = await this.repo.frey.GetTournamentBotPlayers();
        const available = personIds.filter((id) => !active.some((r) => r.playerId === id));
        if (available.length < needed) throw new Error('Not enough available bot players');
        for (const id of available.slice(0, needed)) {
          let reg = regs.find((r) => r.playerId === id);
          if (!reg) {
            reg = new EventRegisteredPlayersEntity();
            reg.event = event;
            reg.playerId = id;
          }
          reg.ignoreSeating = 0;
          reg.replacementId = BOT_REPLACEMENT_ID;
          this.repo.em.persist(reg);
        }
        return { success: true };
      },
      { propagation: TransactionPropagation.REQUIRED }
    );
  }
}
