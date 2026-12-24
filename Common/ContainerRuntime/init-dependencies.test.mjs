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
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

test('initialization prepares cache and separate main/dist subdirectories without replacing contents', () => {
  const root = mkdtempSync(join(tmpdir(), 'pantheon-shared-volume-'));
  const script = fileURLToPath(new URL('./init-dependencies.sh', import.meta.url));
  try {
    assert.equal(spawnSync('/bin/sh', [script, root]).status, 0);
    assert.equal(existsSync(join(root, 'store')), true);
    assert.equal(existsSync(join(root, 'cache/pnpm')), true);
    for (const name of [
      'Frey',
      'Mimir',
      'Frey-dist',
      'Mimir-dist',
      'Hugin-dist',
      'Gullveig-dist',
      'Meili-dist',
      'Hermod-dist',
      'Skirnir-dist',
      'Sigrun-dist',
      'Bragi-dist',
      'Njord-dist',
    ]) {
      assert.equal(existsSync(join(root, 'modules', name)), true, name);
    }
    writeFileSync(join(root, 'modules/Mimir/keep'), 'existing packages');
    writeFileSync(join(root, 'cache/pnpm/keep'), 'existing metadata');
    assert.equal(spawnSync('/bin/sh', [script, root]).status, 0);
    assert.equal(readFileSync(join(root, 'modules/Mimir/keep'), 'utf8'), 'existing packages');
    assert.equal(readFileSync(join(root, 'cache/pnpm/keep'), 'utf8'), 'existing metadata');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
