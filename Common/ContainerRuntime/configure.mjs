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

import { existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export function publicEnvironment(environment) {
  return Object.fromEntries(Object.entries(environment).filter(([key]) => key.startsWith('VITE_')));
}

export function configure(service, root = '/var/www/html', environment = process.env) {
  const client = ['Tyr', 'Forseti', 'Skadi'].includes(service)
    ? join(root, `${service}-dist`)
    : join(root, `${service}-dist/dist/client`);
  if (existsSync(join(client, 'index.html'))) {
    writeFileSync(
      join(client, 'runtime-env.js'),
      `globalThis.__PANTHEON_ENV__ = ${JSON.stringify(publicEnvironment(environment)).replaceAll('<', '\\u003c')};\nglobalThis.dispatchEvent?.(new Event('pantheon:environment'));\n`
    );
  }
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  configure(process.argv[2]);
}
