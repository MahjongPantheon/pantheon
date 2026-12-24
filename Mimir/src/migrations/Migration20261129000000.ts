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

export class Migration20261129000000 extends Migration {
  override async up(): Promise<void> {
    this.addSql(
      `create table gaming_player (player_id int primary key, points int not null default 0 check (points >= 0), rank varchar(16) not null default 'NOVICE', counters jsonb not null);`
    );
    this.addSql(
      `create table gaming_session (match_id varchar(128) primary key, fingerprint varchar(64) not null, changes jsonb not null, finished_at timestamptz not null);`
    );
    this.addSql(
      `create table gaming_session_player (match_id varchar(128) not null references gaming_session(match_id), player_id int not null references gaming_player(player_id), finished_at timestamptz not null, place int not null check (place between 1 and 4), score int not null, wins jsonb not null, primary key(match_id, player_id));`
    );
    this.addSql(
      `create index gaming_session_player_timeline on gaming_session_player(player_id, finished_at desc, match_id desc);`
    );
    this.addSql(
      `create table gaming_achievement (player_id int not null references gaming_player(player_id), achievement_id varchar(64) not null, unlocked_at timestamptz not null, primary key(player_id, achievement_id));`
    );
  }
  override async down(): Promise<void> {
    this.addSql(
      'drop table gaming_achievement; drop table gaming_session_player; drop table gaming_session; drop table gaming_player;'
    );
  }
}
