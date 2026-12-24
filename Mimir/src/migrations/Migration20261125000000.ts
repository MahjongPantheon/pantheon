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

export class Migration20261125000000 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`create table "referee_note" (
      "id" serial primary key,
      "event_id" int not null,
      "player_id" int null,
      "author_id" int not null,
      "content" text not null,
      "created_at" timestamp not null,
      constraint "referee_note_event_id_foreign" foreign key ("event_id")
        references "event" ("id") on update cascade
    );`);
    this.addSql(
      'create index "referee_note_event_id_created_at_index" on "referee_note" ("event_id", "created_at");'
    );
  }

  override async down(): Promise<void> {
    this.addSql('drop table if exists "referee_note" cascade;');
  }
}
