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

import { EventEntity } from './Event.entity.js';

@Entity({ tableName: 'event_registered_players' })
@Unique({ properties: ['event', 'playerId'] })
@Unique({ properties: ['event', 'localId'] })
@Index({ properties: ['ignoreSeating'] })
export class EventRegisteredPlayersEntity {
  @PrimaryKey()
  id!: number;

  @ManyToOne({ fieldName: 'event_id' })
  event!: EventEntity;

  @Property({ fieldName: 'player_id' })
  playerId!: number;

  @Property({ fieldName: 'local_id', type: 'integer', nullable: true })
  localId?: number | null;

  @Property({ fieldName: 'replacement_id', nullable: true })
  replacementId?: number;

  @Property({ fieldName: 'ignore_seating' })
  ignoreSeating!: number;

  @Property({ fieldName: 'team_name', nullable: true })
  teamName?: string;
}
