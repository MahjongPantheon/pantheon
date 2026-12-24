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
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';
import { test } from 'node:test';
import { configure } from './configure.mjs';
import { runtimeEnvironment } from './vite-runtime-env.mjs';

test('startup config exposes public settings only and refreshes on every restart', () => {
  const root = mkdtempSync(join(tmpdir(), 'pantheon-runtime-'));
  try {
    mkdirSync(join(root, 'Tyr'));
    mkdirSync(join(root, 'Tyr-dist'));
    writeFileSync(join(root, 'Tyr-dist/index.html'), '<html></html>');
    const environment = {
      VITE_TYR_URL: 'https://example.test/"\\</script>',
      VITE_BOT_NICKNAME: '',
      DB_MIMIR_PASSWORD: 'private',
      PORT: '41011',
    };
    configure('Tyr', root, environment);
    const script = readFileSync(join(root, 'Tyr-dist/runtime-env.js'), 'utf8');
    assert.ok(!script.includes('private'));
    assert.ok(!script.includes('</script>'));
    const context = {};
    runInNewContext(script, context);
    assert.equal(context.__PANTHEON_ENV__.VITE_TYR_URL, environment.VITE_TYR_URL);
    assert.equal(context.__PANTHEON_ENV__.VITE_BOT_NICKNAME, '');
    assert.equal(existsSync(join(root, 'Tyr-dist/.env.production')), false);
    configure('Tyr', root, { VITE_TYR_URL: 'https://new.test' });
    assert.ok(readFileSync(join(root, 'Tyr-dist/runtime-env.js'), 'utf8').includes('new.test'));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('Vite replaces public values at runtime only for image builds', () => {
  const root = mkdtempSync(join(tmpdir(), 'pantheon-vite-'));
  const previousDirectory = process.cwd();
  const previousMode = process.env.PANTHEON_IMAGE_BUILD;
  try {
    mkdirSync(join(root, 'app'));
    writeFileSync(
      join(root, 'app/env.ts'),
      'const x = import.meta.env.VITE_URL; const addon = import.meta.env.VITE_ENABLE_PANTHEON_ADDON;'
    );
    process.chdir(root);
    const plugin = runtimeEnvironment();
    delete process.env.PANTHEON_IMAGE_BUILD;
    assert.equal(plugin.config(), undefined);
    assert.equal(plugin.transformIndexHtml(), undefined);
    process.env.PANTHEON_IMAGE_BUILD = '1';
    assert.deepEqual(plugin.config().define, {
      'import.meta.env.VITE_URL': 'globalThis.__PANTHEON_ENV__?.VITE_URL',
      'import.meta.env.VITE_ENABLE_PANTHEON_ADDON':
        'globalThis.__PANTHEON_ENV__?.VITE_ENABLE_PANTHEON_ADDON',
    });
    assert.equal(plugin.transformIndexHtml()[0].attrs.src, '/runtime-env.js');
  } finally {
    process.chdir(previousDirectory);
    if (previousMode === undefined) delete process.env.PANTHEON_IMAGE_BUILD;
    else process.env.PANTHEON_IMAGE_BUILD = previousMode;
    rmSync(root, { recursive: true, force: true });
  }
});

test('Forseti and Sigrun receive explicit rollout flags and announce late configuration', () => {
  const root = mkdtempSync(join(tmpdir(), 'pantheon-rollout-'));
  try {
    for (const [service, directory] of [
      ['Forseti', 'Forseti-dist'],
      ['Sigrun', 'Sigrun-dist/dist/client'],
    ]) {
      mkdirSync(join(root, directory), { recursive: true });
      writeFileSync(join(root, directory, 'index.html'), '<html></html>');
      const events = [];
      const context = {
        Event: class {
          constructor(type) {
            this.type = type;
          }
        },
        dispatchEvent: (event) => events.push(event.type),
      };
      for (const flag of [undefined, 'false', 'true']) {
        configure(service, root, {
          ...(flag === undefined ? {} : { VITE_ENABLE_PANTHEON_ADDON: flag }),
          INTERNAL_QUERY_SECRET: 'private',
        });
        const script = readFileSync(join(root, directory, 'runtime-env.js'), 'utf8');
        assert.ok(!script.includes('private'));
        runInNewContext(script, context);
        assert.equal(context.__PANTHEON_ENV__.VITE_ENABLE_PANTHEON_ADDON, flag);
      }
      assert.deepEqual(events, [
        'pantheon:environment',
        'pantheon:environment',
        'pantheon:environment',
      ]);
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
