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

import { LockMode, TransactionPropagation } from '@mikro-orm/core';
import {
  PlatformType,
  SessionStatus,
  TournamentPrize,
  type TournamentPrizes,
  type PlayerInRating,
} from 'tsclients/proto/atoms.pb.js';
import { isOnlineTournament } from '../../../Common/pantheonTournament.js';
import { EventEntity } from '../entities/Event.entity.js';
import { SessionEntity } from '../entities/Session.entity.js';
import { TournamentPrizeEntity } from '../entities/TournamentPrize.entity.js';
import { Model } from './Model.js';

const fields = ['coins', 'gems', 'silverTickets', 'goldTickets'] as const;
function normalize(places: TournamentPrize[]) {
  if (
    places.length > 3 ||
    places.some((prize) =>
      fields.some((key) => !Number.isInteger(prize[key]) || prize[key] < 0 || prize[key] > 1000000)
    )
  )
    throw new Error('Provide up to three prizes with whole amounts between 0 and 1000000');
  return [0, 1, 2].map((index) => TournamentPrize.initialize(places[index]));
}

export class TournamentPrizeModel extends Model {
  hasPrizes(event: EventEntity) {
    return event.tournamentPrizes.some((prize) => fields.some((key) => prize[key] > 0));
  }

  async configure(event: EventEntity, config?: TournamentPrizes | null) {
    if (!config) return;
    const prizes = normalize(config.places);
    if (JSON.stringify(prizes) === JSON.stringify(normalize(event.tournamentPrizes))) return;
    if (
      !this.repo.meta.personId ||
      !(await this.repo.frey.GetSuperadminFlag({ personId: this.repo.meta.personId })).isAdmin
    )
      throw new Error('Only superadmins can change tournament prizes');
    if (event.finished) throw new Error('Cannot change prizes after the tournament is finished');
    if (!isOnlineTournament(event) || event.onlinePlatform !== PlatformType.PLATFORM_TYPE_PANTHEON)
      throw new Error('Prizes require a Pantheon online tournament');
    event.tournamentPrizes = prizes;
  }

  async checkFinishedSessions(event: EventEntity) {
    if (
      await this.repo.em.count(SessionEntity, {
        event: event.id,
        status: {
          $nin: [SessionStatus.SESSION_STATUS_FINISHED, SessionStatus.SESSION_STATUS_CANCELLED],
        },
      })
    )
      throw new Error('Finish all tournament sessions before awarding prizes');
  }

  async schedule(event: EventEntity, standings: PlayerInRating[]) {
    const { personIds: bots } = await this.repo.frey.GetTournamentBotPlayers();
    for (const [index, winner] of standings.slice(0, 3).entries()) {
      const resources = event.tournamentPrizes[index];
      if (
        !resources ||
        !fields.some((key) => resources[key] > 0) ||
        winner.id <= 0 ||
        winner.gamesPlayed <= 0 ||
        bots.includes(winner.id)
      )
        continue;
      const award = new TournamentPrizeEntity();
      award.event = event;
      award.place = index + 1;
      award.personId = winner.id;
      award.eventTitle = event.title;
      award.resources = { ...resources };
      this.repo.em.persist(award);
    }
  }

  /** Frey's event/place receipt also covers a crash after delivery but before this acknowledgment. */
  async deliverPending(eventId?: number) {
    const pending = await this.repo.em.find(
      TournamentPrizeEntity,
      {
        delivered: false,
        ...(eventId ? { event: eventId } : {}),
      },
      { orderBy: { id: 'asc' }, limit: 100 }
    );
    let delivered = 0;
    for (const candidate of pending) {
      try {
        await this.repo.em.transactional(
          async () => {
            const prize = await this.repo.em.findOneOrFail(TournamentPrizeEntity, candidate.id, {
              lockMode: LockMode.PESSIMISTIC_WRITE,
              refresh: true,
            });
            if (prize.delivered) return;
            const result = await this.repo.frey.DeliverTournamentPrize({
              eventId: prize.event.id,
              place: prize.place,
              personId: prize.personId,
              eventTitle: prize.eventTitle,
              resources: prize.resources,
            });
            if (!result.success) throw new Error('Prize delivery was not acknowledged');
            prize.delivered = true;
            this.repo.em.persist(prize);
            delivered++;
          },
          { propagation: TransactionPropagation.REQUIRED }
        );
      } catch (error) {
        this.repo.log.warn(
          { prizeId: candidate.id, error: String(error) },
          'Tournament prize delivery will retry'
        );
      }
    }
    return delivered;
  }
}
