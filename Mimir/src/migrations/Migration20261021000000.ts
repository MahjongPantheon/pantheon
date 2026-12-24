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

export class Migration20261021000000 extends Migration {
  override async up(): Promise<void> {
    this.addSql(
      `alter table "session" add column "next_round_token" varchar(255) not null default gen_random_uuid()::text;`
    );
    this.addSql(`alter table "session" alter column "next_round_token" drop default;`);
    this.addSql(
      `create table "rpc_operation" ("id" varchar(64) primary key, "request_hash" varchar(64) not null, "response" jsonb not null, "created_at" timestamptz not null);`
    );
  }

  override async down(): Promise<void> {
    this.addSql(`drop table "rpc_operation";`);
    this.addSql(`alter table "session" drop column "next_round_token";`);
  }
}
