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

export class Migration20261101000000 extends Migration {
  override async up(): Promise<void> {
    this.addSql(
      `alter table "player_history" alter column "rating" type double precision using "rating"::double precision;`
    );
    this.addSql(
      `alter table "session_results" alter column "rating_delta" type double precision using "rating_delta"::double precision;`
    );
  }

  override async down(): Promise<void> {
    this.addSql(`alter table "player_history" alter column "rating" type int using "rating"::int;`);
    this.addSql(
      `alter table "session_results" alter column "rating_delta" type int using "rating_delta"::int;`
    );
  }
}
