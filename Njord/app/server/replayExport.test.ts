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

import { createServer } from 'node:http';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { once } from 'node:events';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { replayExport } from './replayExport';
import { replayPath } from '../services/replay/ReplayStorage';
import { parseTenhou6 } from '../../../Common/replay/parse';
import type { Tenhou6File } from '../../../Common/replay/encode';

it('serves an inline standard Tenhou6 JSON document from sharded and legacy files', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'njord-tenhou6-export-'));
  const id = 'ab000000-0000-4000-8000-000000000001';
  const source = JSON.parse(
    await readFile(new URL('../../../Common/replay/testdata/usual.json', import.meta.url), 'utf8')
  );
  source.pantheon = { privateExtension: 'do not export' };
  source.extra = { futureMetadata: true };
  source.rule.extra = true;
  const original = JSON.stringify(source);
  await writeFile(join(directory, `${id}.json`), original);
  const server = createServer(replayExport(directory));
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Missing HTTP test address');
  const url = `http://127.0.0.1:${address.port}/replays/${id}.tenhou6.json`;
  try {
    for (const sharded of [false, true]) {
      if (sharded) {
        await mkdir(join(directory, 'ab'));
        await writeFile(replayPath(id, directory), original);
        await rm(join(directory, `${id}.json`));
      }
      const response = await fetch(url);
      expect(response.status).toBe(200);
      expect(response.headers.get('content-type')).toContain('application/json');
      expect(response.headers.get('content-disposition')).toBe(
        `inline; filename="${id}.tenhou6.json"`
      );
      const exported = (await response.json()) as Tenhou6File;
      expect(Object.keys(exported).sort()).toEqual(['log', 'name', 'ref', 'rule', 'sc', 'ver']);
      expect(Object.keys(exported.rule).sort()).toEqual(
        Object.keys(source.rule)
          .filter((key) => key !== 'extra')
          .sort()
      );
      expect(exported.log).toEqual(source.log);
      expect(parseTenhou6(exported).rounds.length).toBeGreaterThan(0);
      const head = await fetch(url, { method: 'HEAD' });
      expect(head.status).toBe(200);
      expect(await head.text()).toBe('');
    }
    expect(await readFile(replayPath(id, directory), 'utf8')).toBe(original);
    expect((await fetch(url, { method: 'POST' })).status).toBe(405);
    expect((await fetch(url.replace(id, '00000000-0000-4000-8000-000000000000'))).status).toBe(404);
    expect((await fetch(url.replace(id, 'invalid'))).status).toBe(404);
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
    await rm(directory, { recursive: true, force: true });
  }
});
