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
  await db.schema
    .createTable('online_message')
    .addColumn('id', 'serial', (column) => column.primaryKey())
    .addColumn('request_id', 'varchar(80)', (column) => column.notNull().unique())
    .addColumn('sender_id', 'integer', (column) =>
      column.references('person.id').onDelete('set null')
    )
    .addColumn('subject', 'varchar(160)', (column) => column.notNull())
    .addColumn('body', 'text', (column) => column.notNull())
    .addColumn('sent_at', 'timestamptz', (column) => column.notNull().defaultTo(sql`now()`))
    .addColumn('resources', 'jsonb', (column) => column.notNull())
    .addColumn('recipient_count', 'integer', (column) => column.notNull().defaultTo(0))
    .execute();
  await db.schema
    .createTable('online_message_recipient')
    .addColumn('message_id', 'integer', (column) =>
      column.notNull().references('online_message.id').onDelete('cascade')
    )
    .addColumn('person_id', 'integer', (column) =>
      column.notNull().references('person.id').onDelete('cascade')
    )
    .addColumn('read', 'boolean', (column) => column.notNull().defaultTo(false))
    .addColumn('claimed', 'boolean', (column) => column.notNull().defaultTo(false))
    .addPrimaryKeyConstraint('online_message_recipient_pk', ['person_id', 'message_id'])
    .execute();
  await db.schema
    .createIndex('online_message_unread')
    .on('online_message_recipient')
    .column('person_id')
    .where(sql<boolean>`"read" = false`)
    .execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.dropTable('online_message_recipient').execute();
  await db.schema.dropTable('online_message').execute();
}
