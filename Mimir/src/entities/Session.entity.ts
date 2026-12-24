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
  Unique,
} from '@mikro-orm/decorators/legacy';
import { OptionalProps } from '@mikro-orm/postgresql';
import { EventEntity } from './Event.entity.js';
import { SessionPlayerEntity } from './SessionPlayer.entity.js';
import { SessionStateEntity } from './SessionState.entity.js';
import { randomUUID } from 'node:crypto';

@Entity({ tableName: 'session' })
@Index({ properties: ['event'] })
@Index({ properties: ['endDate'] })
@Unique({ name: 'session_replay_hash_index', properties: ['event', 'replayHash'] })
@Index({ properties: ['representationalHash'] })
@Index({ properties: ['status'] })
@Index({ properties: ['tableIndex'] })
export class SessionEntity {
  [OptionalProps]?: 'nextRoundToken';

  @PrimaryKey()
  id!: number;

  @Property({ type: 'string' })
  nextRoundToken: string = randomUUID();

  @ManyToOne({ fieldName: 'event_id' })
  event!: EventEntity;

  @OneToMany(() => SessionPlayerEntity, (sp) => sp.session)
  players!: SessionPlayerEntity[];

  @Property({
    nullable: true,
    comment: 'planned / inprogress / prefinished / finished',
  })
  status?: string;

  @Property({
    fieldName: 'table_index',
    nullable: true,
    comment: 'table number in tournament',
  })
  tableIndex?: number;

  @Property({
    fieldName: 'representational_hash',
    nullable: true,
    comment: 'hash to find this game from client mobile app',
  })
  representationalHash?: string;

  @Property({
    fieldName: 'start_date',
    type: 'string',
    columnType: 'timestamp',
    nullable: true,
  })
  startDate?: string;

  @Property({
    fieldName: 'end_date',
    type: 'string',
    columnType: 'timestamp',
    nullable: true,
  })
  endDate?: string;

  @Embedded({
    entity: () => SessionStateEntity,
    nullable: true,
    object: true,
    fieldName: 'intermediate_results',
  })
  intermediateResults?: SessionStateEntity;

  @Property({
    fieldName: 'orig_link',
    nullable: true,
    comment: 'original tenhou game link, for access to replay',
  })
  origLink?: string;

  @Property({
    fieldName: 'replay_hash',
    nullable: true,
    comment: 'tenhou game hash, for deduplication',
  })
  replayHash?: string;

  @Property({
    fieldName: 'extra_time',
    comment: 'extra time for the session in seconds',
  })
  extraTime!: number;
}
