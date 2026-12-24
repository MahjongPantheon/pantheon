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

@Entity({ tableName: 'penalty' })
@Index({ properties: ['event'] })
@Index({ properties: ['session'] })
@Index({ properties: ['assignedBy'] })
@Index({ properties: ['cancelled'] })
@Index({ properties: ['createdAt'] })
@Index({ properties: ['playerId'] })
export class PenaltyEntity {
  @PrimaryKey()
  id!: number;

  @ManyToOne({ fieldName: 'event_id' })
  event!: EventEntity;

  @Property({ fieldName: 'player_id' })
  playerId!: number;

  @ManyToOne({ nullable: true, fieldName: 'session_id' })
  session?: SessionEntity;

  @Property({ fieldName: 'amount' })
  amount!: number;

  @Property({ fieldName: 'assigned_by' })
  assignedBy!: number;

  @Property({ fieldName: 'cancelled' })
  cancelled!: number;

  @Property({ fieldName: 'cancelled_reason', nullable: true })
  cancelledReason?: string;

  @Property({
    fieldName: 'created_at',
    type: 'string',
    columnType: 'timestamp',
  })
  createdAt!: string;

  @Property({ fieldName: 'reason', type: 'text' })
  reason!: string;
}
