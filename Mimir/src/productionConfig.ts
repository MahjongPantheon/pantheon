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

import { GeneratedCacheAdapter } from '@mikro-orm/core';
import { readFileSync } from 'node:fs';
import { createBaseConfig } from './orm.config.js';

export const createProductionConfig = () => ({
  ...createBaseConfig(),
  metadataCache: {
    enabled: true,
    adapter: GeneratedCacheAdapter,
    options: {
      data: JSON.parse(readFileSync(new URL('./metadata.json', import.meta.url), 'utf8')),
    },
  },
});
