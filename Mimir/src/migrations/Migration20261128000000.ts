import { Migration } from '@mikro-orm/migrations';

export class Migration20261128000000 extends Migration {
  override async up(): Promise<void> {
    this.addSql(
      'alter table "event" add column "spectator_delay_seconds" integer not null default 300;'
    );
    this.addSql(
      'alter table "event" add constraint "event_spectator_delay_range" check ("spectator_delay_seconds" between 0 and 900);'
    );
  }
  override async down(): Promise<void> {
    this.addSql('alter table "event" drop column "spectator_delay_seconds";');
  }
}
