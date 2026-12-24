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

import { GHOST_PLAYER_ID } from '../../../Common/constants.js';
import { TransactionPropagation } from '@mikro-orm/core';
import { PenaltyEntity } from '../entities/Penalty.entity.js';
import { Model } from './Model.js';
import { SessionEntity } from '../entities/Session.entity.js';
import {
  CancelPenaltyPayload,
  ChomboResponse,
  GamesAddPenaltyGamePayload,
  GamesAddPenaltyPayload,
  PenaltiesResponse,
} from 'tsclients/proto/mimir.pb.js';
import { PlayerModel } from './PlayerModel.js';
import { EventModel } from './EventModel.js';
import { EventEntity } from '../entities/Event.entity.js';
import { SessionModel } from './SessionModel.js';
import { GenericSuccessResponse, SessionStatus } from 'tsclients/proto/atoms.pb.js';
import { SessionState } from '../helpers/SessionState.js';
import { SessionResultsEntity } from '../entities/SessionResults.entity.js';
import { PlayerHistoryModel } from './PlayerHistoryModel.js';
import { sha1 } from '../helpers/crypto.js';
import { PlayerStatsModel } from './PlayerStatsModel.js';
import { RoundModel } from './RoundModel.js';
import { SessionPlayerEntity } from '../entities/SessionPlayer.entity.js';

export class PenaltyModel extends Model {
  async findBySession(sessionId: number[]) {
    return this.repo.em.findAll(PenaltyEntity, {
      where: { session: { id: { $in: sessionId } } },
    });
  }

  async findByEventId(eventId: number[], onlyActive = false) {
    return this.repo.em.findAll(PenaltyEntity, {
      where: {
        event: { id: { $in: eventId } },
        ...(onlyActive ? { cancelled: 0 } : {}),
      },
    });
  }

  async findByEventAndPlayer(eventId: number, playerId: number) {
    return this.repo.em.findAll(PenaltyEntity, {
      where: {
        event: this.repo.em.getReference(EventEntity, eventId),
        playerId,
      },
    });
  }

  async addPenalty(payload: GamesAddPenaltyPayload) {
    return this.repo.em.transactional(
      async () => {
        const playerModel = this.getModel(PlayerModel);
        if (
          !this.repo.meta.personId ||
          !(
            (await playerModel.isEventAdmin(payload.eventId)) ||
            (await playerModel.isEventReferee(payload.eventId))
          )
        ) {
          throw new Error("You don't have the necessary permissions to add penalties");
        }

        const eventModel = this.getModel(EventModel);
        const event = await eventModel.findById([payload.eventId]);
        if (event.length === 0) {
          throw new Error('Event not found');
        }

        if (!event[0].usePenalty) {
          throw new Error('Penalties are not enabled for this event');
        }

        const player = await playerModel.findById([payload.playerId]);
        if (player.length === 0) {
          throw new Error('Player not found');
        }

        const penalty = this.repo.em.create(PenaltyEntity, {
          event: this.repo.em.getReference(EventEntity, payload.eventId),
          playerId: payload.playerId,
          createdAt: new Date().toISOString(),
          amount: payload.amount,
          reason: payload.reason,
          assignedBy: this.repo.meta.personId ?? 0,
          cancelled: 0,
        });

        const sessionModel = this.getModel(SessionModel);
        const session = await sessionModel.findLastByPlayerAndEvent(
          payload.playerId,
          payload.eventId,
          SessionStatus.SESSION_STATUS_INPROGRESS
        );
        if (session.length > 0) {
          penalty.session = this.repo.em.getReference(SessionEntity, session[0].id);
        }

        await this.repo.skirnir.messagePenaltyApplied(
          payload.playerId,
          payload.eventId,
          payload.amount,
          payload.reason
        );

        this.repo.em.persist(penalty);
        return { success: true };
      },
      { propagation: TransactionPropagation.REQUIRED }
    );
  }

  async addPenaltyGame(payload: GamesAddPenaltyGamePayload) {
    return this.repo.em.transactional(
      async () => {
        const playerModel = this.getModel(PlayerModel);
        if (!this.repo.meta.personId || !(await playerModel.isEventAdmin(payload.eventId))) {
          throw new Error("You don't have the necessary permissions to add penalties");
        }

        const eventModel = this.getModel(EventModel);
        const event = await eventModel.findById([payload.eventId]);
        if (event.length === 0) {
          throw new Error('Event not found');
        }

        const count = event[0].ruleset.playerCount;
        if (
          payload.players.length !== count ||
          new Set(payload.players).size !== count ||
          payload.players.some((id) => id <= 0)
        ) {
          throw new Error(`Penalty games require ${count} distinct real players`);
        }
        const players = await playerModel.findById(payload.players);
        if (players.length !== count) {
          throw new Error('Some players were not found');
        }

        // History stores the session ID as a scalar, so reserve it before the final flush.
        const [{ id }] = await this.repo.em.execute<{ id: number }[]>(
          "select nextval('session_id_seq')::int as id"
        );
        const session = this.repo.em.create(SessionEntity, {
          id,
          event: this.repo.em.getReference(EventEntity, payload.eventId),
          status: SessionStatus.SESSION_STATUS_INPROGRESS,
          representationalHash: sha1(payload.players.join(',') + new Date().getTime().toString()),
          intermediateResults: new SessionState(event[0].ruleset, payload.players).state,
          replayHash: null,
          tableIndex: null,
          players: [],
          extraTime: 0,
        });
        this.repo.em.persist(session);

        const playerHistoryModel = this.getModel(PlayerHistoryModel);

        const penalty = 1 * event[0].ruleset.rules.replacementPlayerFixedPoints;
        let i = 1;
        const promises = [];
        for (const playerId of payload.players) {
          const sessionPlayer = this.repo.em.create(SessionPlayerEntity, {
            session,
            playerId,
            order: i,
          });
          this.repo.em.persist(sessionPlayer);
          const sessionResult = this.repo.em.create(SessionResultsEntity, {
            event: event[0],
            session,
            playerId,
            place: i, // place doesn't matter, everybode get same penalty
            score: event[0].ruleset.rules.startPoints,
            ratingDelta: penalty,
            chips: null,
          });
          this.repo.em.persist(sessionResult);
          promises.push(
            playerHistoryModel.makeNewHistoryItem(
              event[0].ruleset,
              playerId,
              payload.eventId,
              session.id,
              penalty,
              i
            )
          );
          i++;
        }
        if (count === 3) {
          this.repo.em.persist(
            this.repo.em.create(SessionPlayerEntity, {
              session,
              playerId: GHOST_PLAYER_ID,
              order: 4,
            })
          );
        }
        await Promise.all(promises);

        session.endDate = new Date().toISOString();
        session.status = SessionStatus.SESSION_STATUS_FINISHED;
        this.repo.em.persist(session);

        const playerStatsModel = this.getModel(PlayerStatsModel);
        await playerStatsModel.scheduleRebuildPlayersStats(payload.eventId);

        return { sessionHash: session.representationalHash! };
      },
      { propagation: TransactionPropagation.REQUIRED }
    );
  }

  async listPenalties(eventId: number): Promise<PenaltiesResponse> {
    return this.repo.em.transactional(
      async () => {
        const playerModel = this.getModel(PlayerModel);
        if (
          !this.repo.meta.personId ||
          !(
            (await playerModel.isEventAdmin(eventId)) || (await playerModel.isEventReferee(eventId))
          )
        ) {
          throw new Error("You don't have the necessary permissions to list penalties");
        }

        const penalties = await this.findByEventId([eventId]);
        const referees = await playerModel.findById(penalties.map((p) => p.assignedBy));
        return {
          penalties: penalties.map((p) => ({
            who: p.playerId,
            amount: p.amount,
            reason: p.reason,
            assignedBy: p.assignedBy,
            createdAt: p.createdAt,
            isCancelled: !!p.cancelled,
            cancellationReason: p.cancelledReason,
            id: p.id,
          })),
          referees: referees.map((r) => ({
            id: r.id,
            title: r.title,
            tenhouId: r.tenhouId,
            roninId: r.roninId,
            hasAvatar: r.hasAvatar,
            lastUpdate: r.lastUpdate,
          })),
        };
      },
      { propagation: TransactionPropagation.REQUIRED }
    );
  }

  async listMyPenalties(eventId: number, personId: number | null): Promise<PenaltiesResponse> {
    return this.repo.em.transactional(
      async () => {
        if (!personId) {
          throw new Error('Unauthorized to use this endpoint');
        }
        const penalties = await this.findByEventAndPlayer(eventId, personId);
        const playerModel = this.getModel(PlayerModel);
        const referees = await playerModel.findById(penalties.map((p) => p.assignedBy));
        return {
          penalties: penalties.map((p) => ({
            who: p.playerId,
            amount: p.amount,
            reason: p.reason,
            assignedBy: p.assignedBy,
            createdAt: p.createdAt,
            isCancelled: !!p.cancelled,
            cancellationReason: p.cancelledReason,
            id: p.id,
          })),
          referees: referees.map((r) => ({
            id: r.id,
            title: r.title,
            tenhouId: r.tenhouId,
            roninId: r.roninId,
            hasAvatar: r.hasAvatar,
            lastUpdate: r.lastUpdate,
          })),
        };
      },
      { propagation: TransactionPropagation.REQUIRED }
    );
  }

  async cancelPenalty(payload: CancelPenaltyPayload): Promise<GenericSuccessResponse> {
    return this.repo.em.transactional(
      async () => {
        const penalty = await this.repo.em.findOne(PenaltyEntity, {
          id: payload.penaltyId,
        });
        if (!penalty) {
          throw new Error('Penalty not found');
        }

        const playerModel = this.getModel(PlayerModel);
        if (
          !this.repo.meta.personId ||
          !(
            (await playerModel.isEventAdmin(penalty.event.id)) ||
            (await playerModel.isEventReferee(penalty.event.id))
          )
        ) {
          throw new Error("You don't have the necessary permissions to cancel penalties");
        }

        penalty.cancelled = 1;
        penalty.cancelledReason = payload.reason ?? undefined;
        this.repo.em.persist(penalty);
        await this.repo.skirnir.messagePenaltyCancelled(
          penalty.playerId,
          penalty.event.id,
          penalty.amount,
          penalty.cancelledReason ?? ''
        );
        return { success: true };
      },
      { propagation: TransactionPropagation.REQUIRED }
    );
  }

  async listChombo(eventId: number): Promise<ChomboResponse> {
    return this.repo.em.transactional(
      async () => {
        const playerModel = this.getModel(PlayerModel);
        if (
          !this.repo.meta.personId ||
          !(
            (await playerModel.isEventAdmin(eventId)) || (await playerModel.isEventReferee(eventId))
          )
        ) {
          throw new Error("You don't have the necessary permissions to list chombo");
        }

        const event = await this.repo.em.findOne(EventEntity, eventId, {
          populate: ['ruleset'],
        });
        if (!event) {
          throw new Error('Event not found');
        }

        const roundModel = this.getModel(RoundModel);
        const chombo = await roundModel.findChomboInEvent(eventId);
        const players = await playerModel.findById(
          chombo.flatMap((c) => c.hands.map((h) => h.loserId).filter((id): id is number => !!id))
        );
        return {
          chombos: chombo.flatMap((c) =>
            c.hands.map((h) => ({
              playerId: h.loserId!,
              amount: event.ruleset.rules.chomboAmount,
            }))
          ),
          players: players.map((p) => ({
            id: p.id,
            title: p.title,
            hasAvatar: p.hasAvatar,
            lastUpdate: p.lastUpdate,
            tenhouId: p.tenhouId,
            roninId: p.roninId,
          })),
        };
      },
      { propagation: TransactionPropagation.REQUIRED }
    );
  }
}
