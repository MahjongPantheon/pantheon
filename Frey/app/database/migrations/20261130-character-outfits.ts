import { Kysely, sql } from 'kysely';

export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .alterTable('online_rating')
    .addColumn('gems', 'integer', (column) => column.notNull().defaultTo(0))
    .addColumn('unlocked_bond_characters', sql`text[]`, (column) =>
      column.notNull().defaultTo(sql`ARRAY[]::text[]`)
    )
    .addColumn('active_bond_characters', sql`text[]`, (column) =>
      column.notNull().defaultTo(sql`ARRAY[]::text[]`)
    )
    .execute();
  await db.schema
    .alterTable('online_rating')
    .addCheckConstraint('online_gems_nonnegative', sql`gems >= 0`)
    .execute();
  await db.schema
    .alterTable('online_rating')
    .addCheckConstraint(
      'online_outfits_owned',
      sql`active_bond_characters <@ unlocked_bond_characters AND unlocked_bond_characters <@ owned_characters`
    )
    .execute();
  await db.schema
    .alterTable('online_character_action')
    .addColumn('awarded_gems', 'integer', (column) => column.notNull().defaultTo(0))
    .execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.alterTable('online_character_action').dropColumn('awarded_gems').execute();
  for (const name of ['online_gems_nonnegative', 'online_outfits_owned'])
    await db.schema.alterTable('online_rating').dropConstraint(name).execute();
  await db.schema
    .alterTable('online_rating')
    .dropColumn('gems')
    .dropColumn('unlocked_bond_characters')
    .dropColumn('active_bond_characters')
    .execute();
}
