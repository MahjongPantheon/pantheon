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
import { mkdtempSync, writeFileSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { createServer } from 'node:net';
import { healthy, listening, servicePorts } from './healthcheck.mjs';

test('health remains false until preparation and every listener are ready', async () => {
  const root = mkdtempSync(join(tmpdir(), 'pantheon-health-'));
  const readyPath = join(root, 'ready');
  const calls = [];
  try {
    const probe = async (port) => {
      calls.push(port);
      return true;
    };
    const supervisor = () => 'ready';
    assert.equal(await healthy('Mimir', { readyPath, probe, supervisor }), false);
    assert.deepEqual(calls, []);
    writeFileSync(readyPath, '');
    assert.equal(await healthy('Mimir', { readyPath, probe, supervisor }), true);
    assert.deepEqual(calls, servicePorts.Mimir);
    assert.equal(
      await healthy('Mimir', { readyPath, supervisor, probe: async (port) => port !== 41016 }),
      false
    );
    assert.equal(await healthy('Tyr', { readyPath, probe: async (port) => port === 80 }), true);
    assert.equal(await healthy('Mimir', { readyPath, probe, supervisor: () => 'starting' }), false);
    assert.equal(await healthy('Mimir', { readyPath, probe, supervisor: () => 'failed' }), false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

for (const host of ['127.0.0.1', '::1']) {
  test(`readiness connects to workers listening on ${host}`, async () => {
    const server = createServer((socket) => socket.end());
    await new Promise((resolve, reject) => {
      server.once('error', reject);
      server.listen({ host, port: 0 }, resolve);
    });
    try {
      assert.equal(await listening(server.address().port), true);
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  });
}

test('healthcheck worker ports match the owning Supervisor configurations', () => {
  for (const [service, ports] of Object.entries(servicePorts)) {
    if (['Tyr', 'Forseti', 'Skadi'].includes(service)) continue;
    const file =
      service === 'Hermod' ? 'Hermod/configs/supervisord.conf' : `${service}/supervisord.conf`;
    const source = readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8');
    const configured = [
      ...new Set([...source.matchAll(/PORT=(\d+)/g)].map((match) => Number(match[1]))),
    ];
    assert.deepEqual(ports.slice(1), configured, service);
  }
});

test('development readiness probes the watcher rather than disabled production worker ports', async () => {
  const root = mkdtempSync(join(tmpdir(), 'pantheon-dev-health-'));
  const readyPath = join(root, 'ready');
  const previous = process.env.PANTHEON_DEV_WATCH;
  try {
    process.env.PANTHEON_DEV_WATCH = 'true';
    writeFileSync(readyPath, '');
    const calls = [];
    assert.equal(
      await healthy('Mimir', {
        readyPath,
        supervisor: () => 'ready',
        probe: async (port) => {
          calls.push(port);
          return true;
        },
      }),
      true
    );
    assert.deepEqual(calls, [80, 4001]);
    assert.equal(
      await healthy('Mimir', {
        readyPath,
        supervisor: () => 'ready',
        probe: async (port) => port !== 4001,
      }),
      false
    );
  } finally {
    if (previous === undefined) delete process.env.PANTHEON_DEV_WATCH;
    else process.env.PANTHEON_DEV_WATCH = previous;
    rmSync(root, { recursive: true, force: true });
  }
});
