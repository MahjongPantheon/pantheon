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

import { TsMorphMetadataProvider } from '@mikro-orm/reflection';
import { SeedManager } from '@mikro-orm/seeder';
import { Migrator } from '@mikro-orm/migrations';
import { ConfigService } from './services/Config.js';
import { createBaseConfig } from './orm.config.js';

// Source discovery belongs to development, migration CLIs and the build only.
export const createConfig = () => ({
  ...createBaseConfig(),
  metadataProvider: TsMorphMetadataProvider,
  extensions: [SeedManager, Migrator],
  seeder: new ConfigService().test
    ? {
        path: import.meta.dirname + '/seeders',
        pathTs: import.meta.dirname + '/seeders',
        defaultSeeder: 'TestSeeder',
        glob: '!(*.d).{js,ts}',
        emit: 'ts' as const,
        fileName: (className: string) => className,
      }
    : undefined,
});

export default createConfig;
