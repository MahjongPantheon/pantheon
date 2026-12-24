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

import { link, mkdir, readFile, readdir, unlink } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { replayIdPattern } from '../../../../Common/replay/model';

export const replayDirectory = '/var/lib/pantheon/replays';

export function replayPath(id: string, directory = replayDirectory) {
  if (!replayIdPattern.test(id)) throw new Error('Invalid replay identifier');
  return join(directory, id.slice(0, 2), `${id}.json`);
}

/** Link before unlinking so existing readers keep a complete file at either path.
 * Multiple consumers may migrate concurrently; never overwrite a different replay.
 */
export async function migrateReplays(directory = replayDirectory) {
  await mkdir(directory, { recursive: true });
  let migrated = 0;
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if (!entry.isFile() || !entry.name.endsWith('.json')) continue;
    const id = entry.name.slice(0, -5);
    if (!replayIdPattern.test(id)) continue;
    const source = join(directory, entry.name);
    const target = replayPath(id, directory);
    await mkdir(dirname(target), { recursive: true });
    try {
      try {
        await link(source, target);
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
        const [original, existing] = await Promise.all([readFile(source), readFile(target)]);
        if (!original.equals(existing)) throw new Error(`Conflicting replay files: ${id}`);
      }
      await unlink(source);
      migrated++;
    } catch (error) {
      // Another consumer can finish between readdir/link/readFile/unlink.
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    }
  }
  return migrated;
}
