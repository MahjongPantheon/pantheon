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

import { Entity, ManyToOne, PrimaryKey, Property, Unique } from '@mikro-orm/decorators/legacy';
import { EventEntity } from './Event.entity.js';
import type { PantheonTournamentTable } from 'tsclients/proto/mimir.pb.js';

@Entity({ tableName: 'pantheon_tournament' })
export class PantheonTournamentEntity {
  @PrimaryKey()
  id!: number;

  @ManyToOne({ fieldName: 'event_id', deleteRule: 'cascade' })
  @Unique()
  event!: EventEntity;

  @Property({ fieldName: 'seating_id' })
  seatingId!: string;

  @Property()
  phase!: string;

  @Property({ type: 'double', fieldName: 'ready_deadline' })
  readyDeadline = 0;

  @Property({ type: 'json' })
  tables: PantheonTournamentTable[] = [];

  @Property({ type: 'json', fieldName: 'ready_players' })
  readyPlayers: number[] = [];

  @Property({ fieldName: 'dispatch_owner' })
  dispatchOwner = '';

  @Property({ type: 'double', fieldName: 'dispatch_until' })
  dispatchUntil = 0;

  @Property({ fieldName: 'start_notified' })
  startNotified = false;

  @Property({ type: 'json', fieldName: 'disconnected_players' })
  disconnectedPlayers: string[] = [];
}
