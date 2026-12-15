import type { Kysely } from 'kysely';

export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .alterTable('person')
    .addColumn('code_account', 'boolean', (column) => column.notNull().defaultTo(false))
    .execute();
  await db.schema
    .createTable('account_upgrade')
    .addColumn('person_id', 'integer', (column) =>
      column.primaryKey().references('person.id').onDelete('cascade')
    )
    .addColumn('approval_hash', 'varchar(64)', (column) => column.notNull().unique())
    .addColumn('expires_at', 'timestamptz', (column) => column.notNull())
    .addColumn('email', 'varchar(255)', (column) => column.notNull())
    .addColumn('title', 'text', (column) => column.notNull())
    .addColumn('auth_salt', 'text', (column) => column.notNull())
    .addColumn('auth_hash', 'text', (column) => column.notNull())
    .addColumn('original_auth_hash', 'text', (column) => column.notNull())
    .execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.dropTable('account_upgrade').execute();
  await db.schema.alterTable('person').dropColumn('code_account').execute();
}
