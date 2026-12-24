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

import { Migrator } from 'kysely/migration';
import type { Database } from './schema.js';
import { up } from './migrations/20261022_node_baseline.js';

export async function migrate(db: Database) {
  const result = await new Migrator({
    db,
    provider: { getMigrations: async () => ({ '20261022_node_baseline': { up } }) },
  }).migrateToLatest();
  if (result.error) {
    throw result.error;
  }
}
