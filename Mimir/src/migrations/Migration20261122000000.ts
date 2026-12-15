import { Migration } from '@mikro-orm/migrations';

export class Migration20261122000000 extends Migration {
  override async up(): Promise<void> {
    this.addSql(
      'create table "pantheon_session_history" ("id" serial primary key, "session_id" int not null unique references "session" ("id") on delete cascade, "history" text not null);'
    );
  }

  override async down(): Promise<void> {
    this.addSql('drop table "pantheon_session_history";');
  }
}
