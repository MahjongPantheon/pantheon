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

import type { RequestListener } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tenhou6Only } from '../../../Common/replay/encode';
import { replayIdPattern } from '../../../Common/replay/model';
import { replayDirectory, replayPath } from '../services/replay/ReplayStorage';

/** Public JSON resource alongside Socket.IO; no Pantheon-only replay fields. */
export function replayExport(directory = replayDirectory): RequestListener {
  return async (request, response) => {
    const match = /^\/replays\/([^/]+)\.tenhou6\.json$/.exec((request.url ?? '').split('?')[0]);
    if (!match || !replayIdPattern.test(match[1])) {
      response.writeHead(404).end();
      return;
    }
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      response.writeHead(405, { Allow: 'GET, HEAD' }).end();
      return;
    }
    const id = match[1];
    try {
      let data: string;
      try {
        data = await readFile(replayPath(id, directory), 'utf8');
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
        data = await readFile(join(directory, `${id}.json`), 'utf8');
      }
      const body = JSON.stringify(tenhou6Only(JSON.parse(data)), null, 2) + '\n';
      response.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': `inline; filename="${id}.tenhou6.json"`,
        'Content-Length': Buffer.byteLength(body),
        'Cache-Control': 'public, max-age=31536000, immutable',
        'X-Content-Type-Options': 'nosniff',
      });
      response.end(request.method === 'HEAD' ? undefined : body);
    } catch (error) {
      response.writeHead((error as NodeJS.ErrnoException).code === 'ENOENT' ? 404 : 500).end();
    }
  };
}
