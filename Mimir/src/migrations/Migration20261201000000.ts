import { Migration } from '@mikro-orm/migrations';

export class Migration20261201000000 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`create table "event_stream" (
      "event_id" int primary key references "event" ("id") on delete cascade,
      "session_id" int null references "session" ("id") on delete set null,
      "read_key" uuid not null,
      "settings" jsonb not null,
      "revision" int not null,
      "round_id" int not null
    );`);
  }

  override async down(): Promise<void> {
    this.addSql('drop table "event_stream";');
  }
}
