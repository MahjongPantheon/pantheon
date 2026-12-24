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
  Embedded,
  Entity,
  Index,
  ManyToOne,
  OneToMany,
  PrimaryKey,
  Property,
} from '@mikro-orm/decorators/legacy';

import { SessionEntity } from './Session.entity.js';
import { EventEntity } from './Event.entity.js';
import { HandEntity } from './Hand.entity.js';
import { SessionStateEntity } from './SessionState.entity.js';
import { ChomboResult, Round, RoundOutcome } from 'tsclients/proto/atoms.pb.js';

@Entity({ tableName: 'round' })
@Index({ properties: ['event'] })
@Index({ properties: ['session'] })
@Index({ properties: ['outcome'] })
export class RoundEntity {
  @PrimaryKey()
  id!: number;

  @ManyToOne({ fieldName: 'session_id' })
  session!: SessionEntity;

  @ManyToOne({ fieldName: 'event_id' })
  event!: EventEntity;

  @OneToMany(() => HandEntity, (hand) => hand.round)
  hands!: HandEntity[];

  @Property({
    comment: 'ron, tsumo, draw, abortive draw or chombo',
    type: 'varchar',
  })
  outcome!: RoundOutcome;

  @Property({ comment: '1-4 means east1-4, 5-8 means south1-4, etc' })
  round!: number;

  @Property({ comment: 'count of honba sticks' })
  honba!: number;

  @Property({
    nullable: true,
    type: 'json',
    comment: 'list of user ids who called riichi',
  })
  riichi?: number[];

  @Property({
    nullable: true,
    type: 'string',
    columnType: 'timestamp',
    fieldName: 'end_date',
  })
  endDate?: string;

  @Embedded({
    entity: () => SessionStateEntity,
    fieldName: 'last_session_state',
    object: true,
    nullable: true,
  })
  lastSessionState?: SessionStateEntity;

  static chomboHands(chombo: ChomboResult, round?: RoundEntity): HandEntity[] {
    return chombo.loserIds.map((loserId) => HandEntity.fromMessage({ ...chombo, loserId }, round));
  }

  static fromMessage(
    sessionRef: SessionEntity,
    eventRef: EventEntity,
    round: Round,
    lastSessionState?: SessionStateEntity
  ) {
    const entity = new RoundEntity();
    entity.session = sessionRef;
    entity.event = eventRef;
    if (round.ron) {
      entity.outcome = RoundOutcome.ROUND_OUTCOME_RON;
      entity.hands = [HandEntity.fromMessage(round.ron)];
      entity.round = round.ron.roundIndex;
      entity.honba = round.ron.honba;
      entity.riichi = round.ron.riichiBets;
    } else if (round.tsumo) {
      entity.outcome = RoundOutcome.ROUND_OUTCOME_TSUMO;
      entity.hands = [HandEntity.fromMessage(round.tsumo)];
      entity.round = round.tsumo.roundIndex;
      entity.honba = round.tsumo.honba;
      entity.riichi = round.tsumo.riichiBets;
    } else if (round.draw) {
      entity.outcome = RoundOutcome.ROUND_OUTCOME_DRAW;
      entity.hands = [HandEntity.fromMessage(round.draw)];
      entity.round = round.draw.roundIndex;
      entity.honba = round.draw.honba;
      entity.riichi = round.draw.riichiBets;
    } else if (round.abort) {
      entity.outcome = RoundOutcome.ROUND_OUTCOME_ABORT;
      entity.hands = [HandEntity.fromMessage(round.abort)];
      entity.round = round.abort.roundIndex;
      entity.honba = round.abort.honba;
      entity.riichi = round.abort.riichiBets;
    } else if (round.chombo) {
      entity.outcome = RoundOutcome.ROUND_OUTCOME_CHOMBO;
      entity.hands = RoundEntity.chomboHands(round.chombo);
      entity.round = round.chombo.roundIndex;
      entity.honba = round.chombo.honba;
      entity.riichi = [];
    } else if (round.nagashi) {
      entity.outcome = RoundOutcome.ROUND_OUTCOME_NAGASHI;
      entity.hands = [HandEntity.fromMessage(round.nagashi)];
      entity.round = round.nagashi.roundIndex;
      entity.honba = round.nagashi.honba;
      entity.riichi = round.nagashi.riichiBets;
    } else if (round.multiron) {
      entity.outcome = RoundOutcome.ROUND_OUTCOME_MULTIRON;
      entity.hands = round.multiron.wins.map((win) => HandEntity.fromMessage(win));
      entity.hands.forEach((h) => (h.loserId = round.multiron!.loserId));
      entity.round = round.multiron.roundIndex;
      entity.honba = round.multiron.honba;
      entity.riichi = round.multiron.riichiBets;
    }

    entity.endDate = new Date().toISOString();
    entity.lastSessionState = lastSessionState;
    return entity;
  }

  static toMessage(entity: RoundEntity): Round {
    if (entity.outcome === RoundOutcome.ROUND_OUTCOME_RON) {
      return {
        ron: {
          roundIndex: entity.round,
          honba: entity.honba,
          riichiBets: entity.riichi ?? [],
          winnerId: entity.hands[0].winnerId!,
          loserId: entity.hands[0].loserId!,
          paoPlayerId: entity.hands[0].paoPlayerId!,
          openHand: entity.hands[0].openHand!,
          han: entity.hands[0].han!,
          fu: entity.hands[0].fu!,
          yaku: entity.hands[0].yaku ?? [],
          dora: entity.hands[0].dora!,
          uradora: entity.hands[0].uradora!,
          kandora: entity.hands[0].kandora!,
          kanuradora: entity.hands[0].kanuradora!,
        },
      };
    } else if (entity.outcome === RoundOutcome.ROUND_OUTCOME_TSUMO) {
      return {
        tsumo: {
          roundIndex: entity.round,
          honba: entity.honba,
          riichiBets: entity.riichi ?? [],
          winnerId: entity.hands[0].winnerId!,
          paoPlayerId: entity.hands[0].paoPlayerId!,
          openHand: entity.hands[0].openHand!,
          han: entity.hands[0].han!,
          fu: entity.hands[0].fu!,
          yaku: entity.hands[0].yaku ?? [],
          dora: entity.hands[0].dora!,
          uradora: entity.hands[0].uradora!,
          kandora: entity.hands[0].kandora!,
          kanuradora: entity.hands[0].kanuradora!,
        },
      };
    } else if (entity.outcome === RoundOutcome.ROUND_OUTCOME_MULTIRON) {
      return {
        multiron: {
          roundIndex: entity.round,
          honba: entity.honba,
          riichiBets: entity.riichi ?? [],
          loserId: entity.hands[0].loserId!,
          multiRon: entity.hands.length + 1,
          wins: entity.hands.map((hand) => ({
            roundIndex: hand.round,
            winnerId: hand.winnerId!,
            paoPlayerId: hand.paoPlayerId!,
            openHand: hand.openHand!,
            han: hand.han!,
            fu: hand.fu!,
            yaku: hand.yaku ?? [],
            dora: hand.dora!,
            uradora: hand.uradora!,
            kandora: hand.kandora!,
            kanuradora: hand.kanuradora!,
          })),
        },
      };
    } else if (entity.outcome === RoundOutcome.ROUND_OUTCOME_DRAW) {
      return {
        draw: {
          roundIndex: entity.round,
          honba: entity.honba,
          riichiBets: entity.riichi ?? [],
          tempai: entity.hands[0].tempai ?? [],
        },
      };
    } else if (entity.outcome === RoundOutcome.ROUND_OUTCOME_ABORT) {
      return {
        abort: {
          roundIndex: entity.round,
          honba: entity.honba,
          riichiBets: entity.riichi ?? [],
        },
      };
    } else if (entity.outcome === RoundOutcome.ROUND_OUTCOME_CHOMBO) {
      return {
        chombo: {
          roundIndex: entity.round,
          honba: entity.honba,
          loserIds: entity.hands.map((hand) => hand.loserId!),
        },
      };
    } else if (entity.outcome === RoundOutcome.ROUND_OUTCOME_NAGASHI) {
      return {
        nagashi: {
          roundIndex: entity.round,
          honba: entity.honba,
          riichiBets: entity.riichi ?? [],
          tempai: entity.hands[0].tempai ?? [],
          nagashi: entity.hands[0].nagashi ?? [],
        },
      };
    } else {
      return {};
    }
  }
}
