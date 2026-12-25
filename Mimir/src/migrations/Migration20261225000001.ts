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

export class Migration20261225000001 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`alter table "event" add column "tournament_prizes" jsonb not null default '[]';`);
    this.addSql(`create table "tournament_prize" (
      "id" serial primary key,
      "event_id" integer not null references "event" ("id") on delete cascade,
      "place" integer not null check ("place" between 1 and 3),
      "person_id" integer not null,
      "event_title" text not null,
      "resources" jsonb not null,
      "delivered" boolean not null default false,
      constraint "tournament_prize_event_id_place_unique" unique ("event_id", "place")
    );`);
    this.addSql(
      'create index "tournament_prize_delivered_index" on "tournament_prize" ("delivered");'
    );
  }
  override async down(): Promise<void> {
    this.addSql('drop table "tournament_prize";');
    this.addSql('alter table "event" drop column "tournament_prizes";');
  }
}
