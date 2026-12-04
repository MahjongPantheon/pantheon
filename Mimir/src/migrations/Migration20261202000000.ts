import { Migration } from '@mikro-orm/migrations';

export class Migration20261202000000 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`alter table "event_stream" add column "person_id" int not null default 0;`);
    this.addSql(`alter table "event_stream" alter column "person_id" drop default;`);
    this.addSql(`alter table "event_stream"
      drop constraint "event_stream_pkey",
      add primary key ("event_id", "person_id"),
      add constraint "event_stream_event_read_key_unique" unique ("event_id", "read_key");`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table "event_stream"
      drop constraint "event_stream_pkey",
      drop constraint "event_stream_event_read_key_unique",
      add primary key ("event_id"),
      drop column "person_id";`);
  }
}
