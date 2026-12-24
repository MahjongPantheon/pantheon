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

@Entity({ tableName: 'referee_note' })
@Index({ properties: ['event', 'createdAt'] })
export class RefereeNoteEntity {
  @PrimaryKey()
  id!: number;

  @ManyToOne({ fieldName: 'event_id' })
  event!: EventEntity;

  @Property({ fieldName: 'player_id', nullable: true, type: 'integer' })
  playerId?: number;

  @Property({ fieldName: 'author_id' })
  authorId!: number;

  @Property({ fieldName: 'content', type: 'text' })
  content!: string;

  @Property({ fieldName: 'created_at', type: 'string', columnType: 'timestamp' })
  createdAt!: string;
}
