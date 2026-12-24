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

import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { rasterizeSvg, skadiRasterAssets } from '../web/raster-assets.mjs';

const assets = new URL('../assets/', import.meta.url);
const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

test('all SVG sources build to nonempty PNG assets at double resolution', async () => {
  const plugin = skadiRasterAssets();
  plugin.configResolved({ command: 'build' });
  const files = (await readdir(assets, { recursive: true })).filter((name) =>
    name.endsWith('.svg')
  );
  assert.ok(files.length > 0);
  for (const name of files) {
    const path = fileURLToPath(new URL(name, assets));
    const id = await plugin.resolveId.call(
      {
        async resolve(assetId) {
          return { id: assetId };
        },
      },
      path + '?url'
    );
    let emitted;
    const module = await plugin.load.call(
      {
        addWatchFile() {},
        emitFile(asset) {
          emitted = asset;
          return 'png';
        },
      },
      id
    );
    assert.match(module, /import\.meta\.ROLLUP_FILE_URL_png/);
    assert.ok(emitted.name.endsWith('.png'));
    assert.deepEqual(emitted.source.subarray(0, 8), signature, name);
    const svg = await readFile(path, 'utf8');
    const stars = /ranks\/rating-stars-(\d)\.svg$/.exec(name);
    if (stars) assert.equal((svg.match(/href="#star"/g) ?? []).length, Number(stars[1]), name);
    const width = Number(/\bwidth="([\d.]+)"/.exec(svg)[1]);
    const height = Number(/\bheight="([\d.]+)"/.exec(svg)[1]);
    assert.equal(emitted.source.readUInt32BE(16), width * 2, name);
    assert.equal(emitted.source.readUInt32BE(20), height * 2, name);
  }
});

test('development imports serve prepared PNG bytes with the correct MIME type', async () => {
  const plugin = skadiRasterAssets();
  plugin.configResolved({ command: 'serve' });
  let middleware;
  plugin.configureServer({
    middlewares: {
      use(handler) {
        middleware = handler;
      },
    },
  });
  const id = await plugin.resolveId.call(
    {
      async resolve(assetId) {
        return { id: assetId };
      },
    },
    fileURLToPath(new URL('ticket-gold.svg', assets)) + '?url'
  );
  const code = await plugin.load.call({ addWatchFile() {} }, id);
  const url = JSON.parse(code.slice('export default '.length, -1));
  assert.match(url, /^\/__skadi_raster__\/[a-f0-9]+\.png$/);
  const headers = {};
  const response = {
    setHeader(key, value) {
      headers[key] = value;
    },
    end(bytes) {
      this.bytes = bytes;
    },
  };
  middleware({ url }, response, () => assert.fail('PNG request fell through to Vite'));
  assert.equal(response.statusCode, 200);
  assert.equal(headers['content-type'], 'image/png');
  assert.deepEqual(response.bytes.subarray(0, 8), signature);
});

test('SVGs cannot introduce external image dependencies or slip into production', () => {
  assert.throws(
    () =>
      rasterizeSvg(
        '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><image href="https://example.invalid/image.png" width="10" height="10"/></svg>'
      ),
    /self-contained/
  );
  const plugin = skadiRasterAssets();
  assert.throws(
    () =>
      plugin.generateBundle.call(
        {
          error(message) {
            throw new Error(message);
          },
        },
        {},
        { icon: { type: 'asset', fileName: 'assets/icon.svg' } }
      ),
    /Unrasterized/
  );
});
