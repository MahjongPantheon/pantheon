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

import type { MikroORM } from '@mikro-orm/core';
import { Repository } from '../services/Repository.js';
import type { IncomingHttpHeaders } from 'node:http';

export async function createWorkerRepository(orm: MikroORM, headers: IncomingHttpHeaders = {}) {
  const repo = Repository.instance(headers, orm);
  // Cron routes bypass injectRepository; use the same test doubles as Twirp requests.
  repo.mockCache();
  repo.mockFrey();
  repo.mockSkirnir();
  await repo.cache.connect();
  return repo;
}
