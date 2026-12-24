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

export class Migration20261019000000 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`drop index "session_replay_hash_index";`);
    this.addSql(
      `alter table "session" add constraint "session_replay_hash_index" unique ("event_id", "replay_hash");`
    );
  }

  override async down(): Promise<void> {
    this.addSql(`alter table "session" drop constraint "session_replay_hash_index";`);
    this.addSql(`create index "session_replay_hash_index" on "session" ("replay_hash");`);
  }
}
