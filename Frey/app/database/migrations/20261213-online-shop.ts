import { Kysely, sql } from 'kysely';

export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .alterTable('online_rating')
    .addColumn('owned_shop_items', sql`text[]`, (column) =>
      column.notNull().defaultTo(sql`'{}'::text[]`)
    )
    .addColumn('selected_shop_items', sql`text[]`, (column) =>
      column.notNull().defaultTo(sql`ARRAY['stick:classic', 'surface:1']::text[]`)
    )
    .execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .alterTable('online_rating')
    .dropColumn('owned_shop_items')
    .dropColumn('selected_shop_items')
    .execute();
}
