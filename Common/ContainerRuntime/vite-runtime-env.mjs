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

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

function environmentKeys(directory) {
  const keys = new Set();
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const filename = join(directory, entry.name);
    if (entry.isDirectory()) {
      for (const key of environmentKeys(filename)) keys.add(key);
    } else if (/\.[jt]sx?$/.test(entry.name)) {
      for (const match of readFileSync(filename, 'utf8').matchAll(
        /import\.meta\.env\.(VITE_\w+)/g
      )) {
        keys.add(match[1]);
      }
    }
  }
  return keys;
}

// Ordinary development and local production/e2e builds keep Vite's normal env handling.
export function runtimeEnvironment() {
  return {
    name: 'pantheon-runtime-environment',
    apply: 'build',
    config() {
      if (process.env.PANTHEON_IMAGE_BUILD !== '1') return;
      return {
        define: Object.fromEntries(
          [...environmentKeys('app')].map((key) => [
            `import.meta.env.${key}`,
            `globalThis.__PANTHEON_ENV__?.${key}`,
          ])
        ),
      };
    },
    transformIndexHtml() {
      if (process.env.PANTHEON_IMAGE_BUILD !== '1') return;
      return [{ tag: 'script', attrs: { src: '/runtime-env.js' }, injectTo: 'head-prepend' }];
    },
  };
}
