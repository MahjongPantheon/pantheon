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

import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

// Rust consumes the same authored GLBs after build-time meshopt expansion.
// Keep model downloads out of shell startup and the decompressor out of Wasm.
export function skadiModels() {
  const source = fileURLToPath(new URL('../assets/models/', import.meta.url));
  const cache = new URL('../generated/models/', import.meta.url);
  let building = false;
  return {
    name: 'skadi-prepared-models',
    enforce: 'pre',
    configResolved(config) {
      building = config.command === 'build';
    },
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = new URL(req.url, 'http://skadi.invalid');
        const match = /^\/assets\/models\/([A-Za-z0-9-]+\.glb)$/.exec(url.pathname);
        if (!match || url.searchParams.has('url') || url.searchParams.has('import')) return next();
        try {
          const bytes = await readFile(new URL(match[1], cache));
          res.statusCode = 200;
          res.setHeader('content-type', 'model/gltf-binary');
          res.setHeader('cache-control', 'no-cache');
          res.end(bytes);
        } catch {
          res.statusCode = 503;
          res.end('Table resources unavailable.');
        }
      });
    },
    async load(id) {
      if (!building || !id.startsWith(source)) return;
      const [path, query] = id.split('?');
      if (!query || !new URLSearchParams(query).has('url')) return;
      const name = path.slice(source.length);
      if (!/^[A-Za-z0-9-]+\.glb$/.test(name)) return;
      const bytes = await readFile(new URL(name, cache));
      const reference = this.emitFile({ type: 'asset', name, source: bytes });
      return `export default import.meta.ROLLUP_FILE_URL_${reference}`;
    },
  };
}
