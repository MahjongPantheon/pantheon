import { Kysely, sql } from 'kysely';

export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .createTable('tournament_bot')
    .addColumn('slot', 'integer', (c) => c.primaryKey())
    .addColumn('person_id', 'integer', (c) => c.notNull().unique().references('person.id'))
    .addCheckConstraint('tournament_bot_slot', sql`slot BETWEEN 1 AND 3`)
    .execute();
  // An empty password hash cannot authenticate. Keep these identities available
  // for historical results even if this migration is rolled back.
  for (let slot = 1; slot <= 3; slot++) {
    await sql`WITH account AS (
      INSERT INTO person (auth_hash, auth_salt, country, disabled, email, title, nickname)
      VALUES ('', '', '', 1, ${`tournament-bot-${slot}@pantheon.invalid`}, ${`Bot player ${slot}`}, ${`Bot ${slot}`})
      RETURNING id
    ) INSERT INTO tournament_bot (slot, person_id) SELECT ${slot}, id FROM account`.execute(db);
  }
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.dropTable('tournament_bot').execute();
}
