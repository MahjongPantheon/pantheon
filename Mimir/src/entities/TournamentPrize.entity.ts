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
  Entity,
  Index,
  ManyToOne,
  PrimaryKey,
  Property,
  Unique,
} from '@mikro-orm/decorators/legacy';
import type { TournamentPrize } from 'tsclients/proto/atoms.pb.js';
import { EventEntity } from './Event.entity.js';

/** A final standing and prize frozen in the same transaction that finishes its event. */
@Entity({ tableName: 'tournament_prize' })
@Unique({ properties: ['event', 'place'] })
@Index({ properties: ['delivered'] })
export class TournamentPrizeEntity {
  @PrimaryKey()
  id!: number;

  @ManyToOne({ fieldName: 'event_id', deleteRule: 'cascade' })
  event!: EventEntity;

  @Property()
  place!: number;

  @Property({ fieldName: 'person_id' })
  personId!: number;

  @Property({ fieldName: 'event_title', type: 'text' })
  eventTitle!: string;

  @Property({ type: 'json' })
  resources!: TournamentPrize;

  @Property()
  delivered = false;
}
