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

import type { Generated, Kysely } from 'kysely';

export const DIMENSIONS = [
  'country',
  'city',
  'browser',
  'os',
  'device',
  'screen',
  'language',
  'event_type',
  'hostname',
] as const;
export type Dimension = (typeof DIMENSIONS)[number];
export type Dimensions = Record<Dimension, string | null>;
export interface EventTable extends Dimensions {
  id: Generated<string>;
  site_id: string;
  session_id: string;
  created_at: string;
  event_id: number | null;
  event_meta: string | null;
}
export interface Aggregate extends Dimensions {
  id: Generated<number>;
  event_count: number;
  uniq_count: number;
  site_id: string;
}
export interface Schema {
  event: EventTable;
  sys_errors: { id: Generated<string>; source: string; created_at: string; error: string };
  aggregate_day: Aggregate & { day: string };
  aggregate_month: Aggregate & { month: string };
}
export type Database = Kysely<Schema>;
