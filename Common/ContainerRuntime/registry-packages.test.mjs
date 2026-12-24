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
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const root = new URL('../../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');

test('game and seating packages resolve through integrity-pinned npm releases', () => {
  for (const [service, packages] of [
    ['Njord', ['riichi-rs-node', 'rs-mahjong-bot-node']],
    ['Mimir', ['mahjong-seatings-rs-node']],
    ['Skadi', ['riichi-rs-bundlers']],
  ]) {
    const manifest = JSON.parse(read(`${service}/package.json`));
    const lockfile = read(`${service}/pnpm-lock.yaml`);
    for (const name of packages) {
      const version = manifest.dependencies[name];
      assert.match(version, /^\d+\.\d+\.\d+$/, `${service}: ${name}`);
      assert.ok(
        lockfile.includes(`  ${name}@${version}:\n    resolution: {integrity: sha512-`),
        `${service}: ${name} must resolve to the published package`
      );
      assert.doesNotMatch(lockfile, new RegExp(`${name}@(?:file:|link:)`));
    }
  }
});

test('Njord and Skadi Dockerfiles do not require local Rust package contexts', () => {
  for (const service of ['Njord', 'Skadi'])
    assert.doesNotMatch(
      read(`${service}/Dockerfile`),
      /COPY\s+--from=(riichi_node|mahjong_bot_node|riichi_bundlers)\b/
    );
});
