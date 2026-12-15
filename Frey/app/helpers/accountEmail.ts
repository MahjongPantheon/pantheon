import { sql } from 'kysely';
import type { Database } from '../database/db';
import { ExistsError } from './errors';

/** Call inside the writer's transaction. Serialize email claims across account paths. */
export async function assertEmailAvailable(db: Database, email: string, exceptPersonId?: number) {
  const normalized = email.trim().toLowerCase();
  await sql`select pg_advisory_xact_lock(hashtextextended(${'frey-email:' + normalized}, 0))`.execute(
    db
  );
  let query = db
    .selectFrom('person')
    .select('id')
    .where(sql<boolean>`lower(email) = ${normalized}`);
  if (exceptPersonId !== undefined) query = query.where('id', '!=', exceptPersonId);
  if (await query.executeTakeFirst()) throw new ExistsError('Email is already registered');
}
