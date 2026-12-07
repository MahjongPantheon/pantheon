import { Kysely, sql } from 'kysely';

export async function up(db: Kysely<unknown>): Promise<void> {
  await sql`create unique index person_access_event_observer_unique
    on person_access (event_id, person_id) where acl_name = 'OBSERVER_FOR_EVENT'`.execute(db);
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await sql`drop index person_access_event_observer_unique`.execute(db);
}
