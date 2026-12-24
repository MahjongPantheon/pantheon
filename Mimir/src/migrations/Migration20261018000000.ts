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

export class Migration20261018000000 extends Migration {
  override async up(): Promise<void> {
    this.addSql(
      `alter table "player_history" alter column "avg_place" type real using "avg_place"::real;`
    );
    this.addSql(
      `insert into "jobs_queue" ("job_arguments", "job_name", "created_at")
       select json_build_object('eventId', "id")::text, 'scoring', now() from "event";`
    );
  }

  override async down(): Promise<void> {
    this.addSql(`delete from "jobs_queue" where "job_name" = 'scoring';`);
    this.addSql(
      `alter table "player_history" alter column "avg_place" type int using "avg_place"::int;`
    );
  }
}
