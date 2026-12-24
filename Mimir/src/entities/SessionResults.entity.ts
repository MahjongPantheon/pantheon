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

import { Entity, Index, ManyToOne, PrimaryKey, Property } from '@mikro-orm/decorators/legacy';

import { EventEntity } from './Event.entity.js';
import { SessionEntity } from './Session.entity.js';

@Entity({ tableName: 'session_results' })
@Index({ properties: ['event'] })
@Index({ properties: ['session'] })
export class SessionResultsEntity {
  @PrimaryKey()
  id!: number;

  @ManyToOne({ fieldName: 'event_id' })
  event!: EventEntity;

  @ManyToOne({ fieldName: 'session_id' })
  session!: SessionEntity;

  @Property({ fieldName: 'player_id' })
  playerId!: number;

  @Property()
  place!: number;

  @Property({
    comment: 'how many points player has at the end, before any uma/oka calc',
  })
  score!: number;

  @Property({
    fieldName: 'rating_delta',
    type: 'double',
    comment: 'resulting score after uma/oka and starting points subtraction',
  })
  ratingDelta!: number;

  @Property({ nullable: true })
  chips?: number;
}
