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
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout } from 'node:timers/promises';
import test from 'node:test';
import { gzipSync } from 'node:zlib';

for (const mode of ['development', 'container']) {
  test(`${mode} Nginx keeps replay URLs stable across prefix storage and migration`, async (t) => {
    const directory = await mkdtemp(join(tmpdir(), 'skadi-replay-http-'));
    const storage = join(directory, 'replays');
    const site = join(directory, 'site');
    const assets = ['script.js', 'style.css', 'font.woff2', 'model.glb', 'client.wasm', 'icon.svg'];
    const payload = Buffer.from('Skadi precompressed asset fixture.\n'.repeat(20));
    await mkdir(join(site, 'assets'), { recursive: true });
    for (const path of [...assets.map((asset) => `assets/${asset}`), 'sw.js']) {
      await writeFile(join(site, path), payload);
      await writeFile(join(site, `${path}.gz`), gzipSync(payload, { level: 9 }));
    }
    await writeFile(join(site, 'assets/identity.js'), payload);
    const id = 'ab000000-0000-4000-8000-000000000001';
    const upper = 'F3000000-0000-4000-8000-000000000002';
    await mkdir(join(storage, 'ab'), { recursive: true });
    await mkdir(join(storage, 'F3'));
    await writeFile(join(storage, `${id}.json`), '{"source":"legacy"}\n');
    await writeFile(join(storage, 'F3', `${upper}.json`), '{"source":"uppercase"}\n');
    const socket = createServer();
    socket.listen(0, '127.0.0.1');
    await once(socket, 'listening');
    const port = socket.address().port;
    await new Promise((resolve) => {
      socket.close(resolve);
    });
    const config = await readFile(new URL(`../skadi-${mode}.nginx.conf`, import.meta.url), 'utf8');
    const filename = join(directory, 'nginx.conf');
    await writeFile(
      filename,
      `
pid ${directory}/nginx.pid;
error_log stderr;
events {}
http {
  access_log off;
  ${config
    .replace('listen 80;', `listen 127.0.0.1:${port};`)
    .replaceAll('/var/lib/pantheon/replays', storage)
    .replaceAll('/var/www/html/Skadi-dist', site)
    .replaceAll('gzip on;', 'gzip off;')}
}
`
    );
    const nginx = spawn(
      'nginx',
      ['-p', directory + '/', '-c', filename, '-g', 'daemon off; master_process off;'],
      {
        stdio: ['ignore', 'ignore', 'pipe'],
      }
    );
    let errors = '';
    nginx.stderr.on('data', (value) => {
      errors += value;
    });
    try {
      await once(nginx, 'spawn');
      const url = `http://127.0.0.1:${port}/replays/${id}.json`;
      let legacy;
      for (let attempt = 0; attempt < 100; attempt++) {
        assert.equal(nginx.exitCode, null, errors);
        try {
          legacy = await fetch(url);
          break;
        } catch {
          await setTimeout(20);
        }
      }
      assert.ok(legacy, errors);
      assert.equal(legacy.status, 200);
      assert.deepEqual(await legacy.json(), { source: 'legacy' });
      assert.match(legacy.headers.get('content-type'), /application\/json/);
      assert.equal(legacy.headers.get('cache-control'), 'public, max-age=31536000, immutable');

      await writeFile(join(storage, 'ab', `${id}.json`), '{"source":"sharded"}\n');
      assert.deepEqual(await (await fetch(url)).json(), { source: 'sharded' });
      await rm(join(storage, `${id}.json`));
      assert.deepEqual(await (await fetch(url)).json(), { source: 'sharded' });
      assert.deepEqual(
        await (await fetch(`http://127.0.0.1:${port}/replays/${upper}.json`)).json(),
        { source: 'uppercase' }
      );
      for (const path of [
        `ab/${id}.json`,
        `${id}.tmp`,
        '00000000-0000-4000-8000-000000000000.json',
      ]) {
        const response = await fetch(`http://127.0.0.1:${port}/replays/${path}`);
        assert.equal(response.status, 404, path);
        await response.arrayBuffer();
      }
      if (mode === 'container') {
        await t.test(
          'serves gzip sidecars and original fallbacks without dynamic compression',
          async () => {
            for (const path of [...assets.map((asset) => `assets/${asset}`), 'sw.js']) {
              const assetUrl = `http://127.0.0.1:${port}/${path}`;
              const compressed = await fetch(assetUrl, { headers: { 'Accept-Encoding': 'gzip' } });
              assert.equal(compressed.status, 200, path);
              assert.equal(compressed.headers.get('content-encoding'), 'gzip', path);
              assert.match(compressed.headers.get('vary'), /Accept-Encoding/, path);
              assert.deepEqual(Buffer.from(await compressed.arrayBuffer()), payload, path);
              const plain = await fetch(assetUrl, { headers: { 'Accept-Encoding': 'identity' } });
              assert.equal(plain.status, 200, path);
              assert.equal(plain.headers.get('content-encoding'), null, path);
              assert.deepEqual(Buffer.from(await plain.arrayBuffer()), payload, path);
            }
            const fallback = await fetch(`http://127.0.0.1:${port}/assets/identity.js`, {
              headers: { 'Accept-Encoding': 'gzip' },
            });
            assert.equal(fallback.status, 200);
            assert.equal(fallback.headers.get('content-encoding'), null);
            assert.deepEqual(Buffer.from(await fallback.arrayBuffer()), payload);
          }
        );
      }
    } finally {
      if (nginx.exitCode === null && nginx.signalCode === null) {
        const exited = once(nginx, 'exit');
        nginx.kill('SIGTERM');
        await exited;
      }
      await rm(directory, { recursive: true, force: true });
    }
  });
}
