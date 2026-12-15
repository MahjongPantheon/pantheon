import { Kysely, sql } from 'kysely';

export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .alterTable('online_rating')
    .addColumn('outfit_gems', 'jsonb', (column) => column.notNull().defaultTo(sql`'{}'::jsonb`))
    .execute();
  await db.schema
    .createTable('online_outfit_action')
    .addColumn('person_id', 'integer', (column) =>
      column.notNull().references('online_rating.person_id').onDelete('cascade')
    )
    .addColumn('request_id', 'varchar(80)', (column) => column.notNull())
    .addColumn('character_id', 'text', (column) => column.notNull())
    .addColumn('amount', 'integer', (column) => column.notNull())
    .addColumn('created_at', 'timestamptz', (column) => column.notNull().defaultTo(sql`now()`))
    .addPrimaryKeyConstraint('online_outfit_action_pk', ['person_id', 'request_id'])
    .addCheckConstraint('online_outfit_amount_valid', sql`amount > 0 AND amount <= 20`)
    .execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.dropTable('online_outfit_action').execute();
  await db.schema.alterTable('online_rating').dropColumn('outfit_gems').execute();
}
