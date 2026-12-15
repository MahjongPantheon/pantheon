import { Kysely, sql } from 'kysely';

export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .createTable('online_rating')
    .addColumn('person_id', 'integer', (column) =>
      column.primaryKey().references('person.id').onDelete('cascade')
    )
    .addColumn('points', 'integer', (column) => column.notNull().defaultTo(0))
    .addColumn('rank', 'varchar(16)', (column) => column.notNull().defaultTo('NOVICE'))
    .addCheckConstraint('online_rating_points_nonnegative', sql`points >= 0`)
    .addCheckConstraint(
      'online_rating_rank_range',
      sql`rank in ('NOVICE', 'ROOKIE', 'ADVANCED', 'EXPERT', 'MASTER', 'GRANDMASTER')`
    )
    .execute();
  await db.schema
    .createTable('online_rating_session')
    .addColumn('match_id', 'varchar(128)', (column) => column.primaryKey())
    .addColumn('fingerprint', 'text', (column) => column.notNull())
    .addColumn('changes', 'jsonb', (column) => column.notNull())
    .addColumn('created_at', 'timestamptz', (column) => column.notNull().defaultTo(sql`now()`))
    .execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.dropTable('online_rating_session').execute();
  await db.schema.dropTable('online_rating').execute();
}
