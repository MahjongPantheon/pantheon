import { Migration } from '@mikro-orm/migrations';

export class Migration20261130000000 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`create table pantheon_tournament (
      id serial primary key,
      event_id integer not null unique references event(id) on delete cascade,
      seating_id varchar(255) not null,
      phase varchar(255) not null,
      ready_deadline double precision not null default 0,
      tables jsonb not null default '[]',
      ready_players jsonb not null default '[]',
      dispatch_owner varchar(255) not null default '',
      dispatch_until double precision not null default 0,
      start_notified boolean not null default false,
      disconnected_players jsonb not null default '[]'
    );`);
  }
  override async down(): Promise<void> {
    this.addSql('drop table pantheon_tournament;');
  }
}
