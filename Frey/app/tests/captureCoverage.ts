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

import { Session } from 'node:inspector/promises';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { takeCoverage } from 'node:v8';

/** Keep the executed JavaScript alongside V8 ranges for AST-based source remapping. */
export async function captureCoverage(directory: string) {
  const session = new Session();
  const scripts: Array<{ scriptId: string; url: string }> = [];
  session.connect();
  session.on('Debugger.scriptParsed', ({ params }) => {
    if (params.url.startsWith('file:') && !params.url.includes('/node_modules/')) {
      scripts.push(params);
    }
  });
  try {
    await session.post('Debugger.enable');
    const sources: Record<string, string> = {};
    for (const script of scripts) {
      sources[script.url] = (
        await session.post('Debugger.getScriptSource', {
          scriptId: script.scriptId,
        })
      ).scriptSource;
    }
    await writeFile(join(directory, 'sources.json'), JSON.stringify(sources));
    takeCoverage();
  } finally {
    session.disconnect();
  }
}
