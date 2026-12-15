import { type Kysely, sql } from 'kysely';

export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .alterTable('person')
    .addColumn('nickname', 'varchar(12)', (column) => column.notNull().defaultTo(''))
    .execute();
  await db.schema
    .createIndex('person_nickname_lower')
    .on('person')
    .expression(sql`lower(nickname)`)
    .unique()
    .where(sql<boolean>`nickname <> '' AND lower(nickname) <> 'noname'`)
    .execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.alterTable('person').dropColumn('nickname').execute();
}
