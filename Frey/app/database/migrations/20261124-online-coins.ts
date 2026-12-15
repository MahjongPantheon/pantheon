import { Kysely, sql } from 'kysely';

export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .alterTable('online_rating')
    .addColumn('coins', 'integer', (column) => column.notNull().defaultTo(3000))
    .addColumn('last_coin_refill_at', 'timestamptz')
    .execute();
  await db.schema
    .alterTable('online_rating')
    .addCheckConstraint('online_coins_nonnegative', sql`coins >= 0`)
    .execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .alterTable('online_rating')
    .dropColumn('last_coin_refill_at')
    .dropColumn('coins')
    .execute();
}
