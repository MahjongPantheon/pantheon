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

import { Migration } from '@mikro-orm/migrations';

export class Migration20261130000000 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`create table pantheon_tournament (
      id serial primary key,
      event_id integer not null unique references event(id) on delete cascade,
      seating_id varchar(255) not null,
      phase varchar(255) not null,
      ready_deadline double precision not null default 0,
      tables jsonb not null default '[]',
      ready_players jsonb not null default '[]',
      dispatch_owner varchar(255) not null default '',
      dispatch_until double precision not null default 0,
      start_notified boolean not null default false,
      disconnected_players jsonb not null default '[]'
    );`);
  }
  override async down(): Promise<void> {
    this.addSql('drop table pantheon_tournament;');
  }
}
