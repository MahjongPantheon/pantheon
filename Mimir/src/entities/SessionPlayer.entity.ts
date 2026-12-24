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

import type { SessionEntity } from './Session.entity.js';

@Entity({ tableName: 'session_players' })
@Index({ properties: ['session', 'playerId'] })
export class SessionPlayerEntity {
  @PrimaryKey()
  id!: number;

  @Property({
    comment: 'Order of the player at the table, 1 = first east, 2 = first south, etc',
  })
  order!: number;

  @Property({ fieldName: 'player_id' })
  playerId!: number;

  @ManyToOne({ fieldName: 'session_id' })
  session!: SessionEntity;
}
