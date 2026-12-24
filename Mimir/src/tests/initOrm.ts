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

import { MikroORM } from '@mikro-orm/core';
import config from '../mikro-orm.config.js';
import { SqliteDriver } from '@mikro-orm/sqlite';

process.env.TEST = 'true';

// For tests that do not require full postgres setup

export async function init() {
  return await MikroORM.init({
    ...config(),
    driver: SqliteDriver,
    entities: [import.meta.dirname + '/../../dist/**/*.entity.js'],
    entitiesTs: [import.meta.dirname + '/../../src/**/*.entity.ts'],
    debug: false,
    dbName: ':memory:',
    user: undefined,
    password: undefined,
    host: undefined,
    port: undefined,
    preferTs: true,
  });
}
