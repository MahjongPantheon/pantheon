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

import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Resvg } from '@resvg/resvg-js';

export function rasterizeSvg(source) {
  const svg = new Resvg(source, {
    fitTo: { mode: 'zoom', value: 2 },
    font: { loadSystemFonts: false },
  });
  if (svg.imagesToResolve().length) throw new Error('Skadi SVG assets must be self-contained.');
  return svg.render().asPng();
}

// Keep logical asset names in Rust; only their URLs change to prepared pixels.
export function skadiRasterAssets() {
  const source = fileURLToPath(new URL('../assets/', import.meta.url));
  const virtual = '\0skadi-raster:';
  const rasters = new Map();
  let building = false;
  return {
    name: 'skadi-raster-assets',
    enforce: 'pre',
    configResolved(config) {
      building = config.command === 'build';
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const path = new URL(req.url ?? '/', 'http://skadi.invalid').pathname;
        const match = /^\/__skadi_raster__\/([a-f0-9]{64})\.png$/.exec(path);
        if (!match) return next();
        const png = rasters.get(match[1]);
        res.statusCode = png ? 200 : 404;
        res.setHeader('content-type', png ? 'image/png' : 'text/plain');
        res.setHeader('cache-control', 'public, max-age=31536000, immutable');
        res.end(png ?? 'Raster resource unavailable.');
      });
    },
    async resolveId(id, importer) {
      const [path, query] = id.split('?');
      if (!path.endsWith('.svg') || !new URLSearchParams(query).has('url')) return;
      const resolved = await this.resolve(id, importer, { skipSelf: true });
      if (resolved?.id.startsWith(source)) return virtual + resolved.id.split('?')[0] + '.js';
    },
    async load(id) {
      if (!id.startsWith(virtual)) return;
      // A virtual JS module avoids Vite's native asset loader serving the SVG first.
      const path = id.slice(virtual.length, -3);
      this.addWatchFile(path);
      const svg = await readFile(path);
      const key = createHash('sha256').update(svg).digest('hex');
      let png = rasters.get(key);
      if (!png) {
        png = rasterizeSvg(svg);
        rasters.set(key, png);
        // Bound Vite's retained pixels during long editing sessions.
        if (rasters.size > 128) rasters.delete(rasters.keys().next().value);
      }
      if (!building)
        return `export default ${JSON.stringify('/__skadi_raster__/' + key + '.png')};`;
      const reference = this.emitFile({
        type: 'asset',
        name: basename(path, '.svg') + '.png',
        source: png,
      });
      return `export default import.meta.ROLLUP_FILE_URL_${reference};`;
    },
    generateBundle(_, bundle) {
      for (const file of Object.values(bundle)) {
        if (file.type === 'asset' && file.fileName.endsWith('.svg'))
          this.error('Unrasterized Skadi asset: ' + file.fileName);
      }
    },
  };
}
