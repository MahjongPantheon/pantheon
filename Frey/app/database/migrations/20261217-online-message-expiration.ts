/*
 * This file is part of Pantheon.
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
 * GNU General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with this program. If not, see <https://www.gnu.org/licenses/>.
 */

import { Kysely, sql } from 'kysely';

export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema.alterTable('online_message').addColumn('expires_at', 'timestamptz').execute();
  await db.schema
    .createIndex('online_message_expiration')
    .on('online_message')
    .column('expires_at')
    .where(sql<boolean>`expires_at is not null`)
    .execute();
  await db.schema
    .createIndex('online_message_deliveries')
    .on('online_message_recipient')
    .column('message_id')
    .execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.dropIndex('online_message_deliveries').execute();
  await db.schema.dropIndex('online_message_expiration').execute();
  await db.schema.alterTable('online_message').dropColumn('expires_at').execute();
}
