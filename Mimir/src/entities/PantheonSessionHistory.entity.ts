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
import { SessionEntity } from './Session.entity.js';

@Entity({ tableName: 'pantheon_session_history' })
export class PantheonSessionHistoryEntity {
  @PrimaryKey()
  id!: number;

  @ManyToOne({
    fieldName: 'session_id',
    deleteRule: 'cascade',
    updateRule: 'no action',
    foreignKeyName: 'pantheon_session_history_session_id_fkey',
  })
  @Unique({ name: 'pantheon_session_history_session_id_key' })
  session!: SessionEntity;

  @Property({ type: 'text' })
  history!: string;
}
