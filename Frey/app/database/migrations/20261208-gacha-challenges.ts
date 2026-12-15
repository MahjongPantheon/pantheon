import { sql, type Kysely } from 'kysely';

export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .createTable('online_character_challenge')
    .addColumn('id', 'uuid', (column) => column.primaryKey())
    .addColumn('person_id', 'integer', (column) =>
      column.notNull().references('person.id').onDelete('cascade')
    )
    .addColumn('character_id', 'text', (column) => column.notNull())
    .addColumn('status', 'text', (column) => column.notNull().defaultTo('OFFERED'))
    .addColumn('match_id', 'uuid', (column) => column.unique())
    .addColumn('player_score', 'integer', (column) => column.notNull().defaultTo(0))
    .addColumn('target_score', 'integer', (column) => column.notNull().defaultTo(0))
    .addColumn('forfeited', 'boolean', (column) => column.notNull().defaultTo(false))
    .addColumn('awarded_gems', 'integer', (column) => column.notNull().defaultTo(0))
    .addColumn('acknowledged', 'boolean', (column) => column.notNull().defaultTo(false))
    .addColumn('created_at', 'timestamptz', (column) => column.notNull().defaultTo(sql`now()`))
    .addCheckConstraint(
      'online_character_challenge_status',
      sql`status in ('OFFERED', 'PLAYING', 'WON', 'LOST', 'DECLINED')`
    )
    .execute();
  await db.schema
    .createIndex('online_character_challenge_pending')
    .on('online_character_challenge')
    .column('person_id')
    .unique()
    .where(sql<boolean>`acknowledged = false`)
    .execute();
  await db.schema
    .alterTable('online_character_action')
    .addColumn('challenge_id', 'uuid', (column) =>
      column.references('online_character_challenge.id')
    )
    .execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.alterTable('online_character_action').dropColumn('challenge_id').execute();
  await db.schema.dropTable('online_character_challenge').execute();
}
