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

// Validate Compose JSON rendered by bin/pantheon infra-test; runs inside Node's container.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const directory = process.argv[2];
const read = (name) => readFileSync(join(directory, name), 'utf8');
const load = (name) => JSON.parse(read(`${name}.json`));
const applications =
  'tyr forseti sigrun bragi frey mimir hugin gullveig meili hermod skirnir njord skadi'.split(' ');
const infrastructure = 'db redis pgadmin cadvisor dbwatcher grafana dozzle'.split(' ');
const assertRegistryPackages = (data, label) => {
  for (const [name, service] of Object.entries(data.services)) {
    if (['njord.pantheon.internal', 'skadi.pantheon.internal'].includes(name))
      assert.equal(service.build?.additional_contexts, undefined, `${label}: ${name}`);
    for (const mount of service.volumes ?? []) {
      assert.ok(
        !/^\/var\/www\/(riichi-rs|rs-mahjong-bot|mahjong-seatings-rs)\//.test(mount.target),
        `${label}: ${name} must install published packages without neighboring checkouts`
      );
    }
  }
};
const assertLogRotation = (data, label) => {
  for (const [name, service] of Object.entries(data.services)) {
    assert.deepEqual(
      service.logging,
      { driver: 'json-file', options: { 'max-size': '10m', 'max-file': '3' } },
      `${label}: ${name} must bound container logs so PostgreSQL can retain disk space`
    );
  }
};
const assertRestartPolicies = (data, label) => {
  for (const name of [...applications, ...infrastructure]) {
    assert.equal(
      data.services[`${name}.pantheon.internal`].restart,
      'unless-stopped',
      `${label}: ${name} must recover after a host reboot and respect manual stops`
    );
  }
  for (const name of ['dependencies-init', 'development-init', 'fenrir.pantheon.internal']) {
    if (data.services[name]) {
      assert.equal(data.services[name].restart ?? 'no', 'no', `${label}: ${name}`);
    }
  }
};
const ports = Object.fromEntries(
  'mimir sigrun tyr frey forseti bragi hermod hugin gullveig skirnir fenrir meili njord skadi'
    .split(' ')
    .map((name, i) => [name, 4001 + i])
);
Object.assign(ports, {
  db: 5532,
  redis: 6379,
  pgadmin: 5632,
  grafana: 3000,
  cadvisor: 8080,
  dbwatcher: 9187,
  dozzle: 8050,
});
const sorted = (value) => {
  if (Array.isArray(value)) return value.map(sorted);
  if (value && typeof value === 'object')
    return Object.fromEntries(
      Object.keys(value)
        .sort()
        .map((key) => [key, sorted(value[key])])
    );
  return value;
};
for (const mode of ['dev', 'source', 'image']) {
  for (const arch of ['amd64', 'arm64']) {
    const data = load(`${mode}-${arch}`);
    assert.equal(data.name, 'pantheon');
    assertRegistryPackages(data, `${mode}-${arch}`);
    assertLogRotation(data, `${mode}-${arch}`);
    const benchmark = data.services['njord-benchmark'];
    assert.deepEqual(benchmark.profiles, ['benchmark']);
    assert.deepEqual(benchmark.entrypoint, ['node', '--import', 'tsx', 'app/benchmark/main.ts']);
    assert.equal(benchmark.user, 'user');
    assert.equal(benchmark.init, true);
    assert.equal(benchmark.read_only, true);
    assert.equal(benchmark.restart, 'no');
    assert.equal(benchmark.ports, undefined);
    assert.equal(benchmark.depends_on, undefined);
    assert.deepEqual(Object.keys(benchmark.networks), ['internal_net']);
    assert.ok(benchmark.tmpfs.includes('/tmp'));
    for (const target of ['/var/www/html/Njord', '/var/www/html/Common']) {
      const mount = benchmark.volumes.find((volume) => volume.target === target);
      assert.equal(mount?.type, 'bind');
      assert.equal(mount?.read_only, true);
    }
    const output = benchmark.volumes.find(
      (volume) => volume.target === '/var/www/html/Njord/benchmark.local'
    );
    assert.equal(output?.type, 'bind');
    assert.equal(output?.read_only ?? false, false);
    if (mode !== 'dev') assertRestartPolicies(data, `${mode}-${arch}`);
    for (const [name, port] of Object.entries(ports)) {
      assert.ok(
        data.services[`${name}.pantheon.internal`].ports.some((p) => p.published === String(port)),
        `${mode}: ${name}:${port}`
      );
    }
    for (const name of applications) {
      const service = data.services[`${name}.pantheon.internal`];
      if (mode === 'dev') assert.equal(service.restart ?? 'no', 'no', `${mode}: ${name}`);
      assert.equal(service.labels['io.pantheon.mode'], mode);
      assert.equal(service.healthcheck.interval, '30s', `${mode}: ${name} health cadence`);
      assert.equal(service.healthcheck.start_interval, '5s');
      const startPeriod = name === 'skadi' && mode !== 'image' ? '2m0s' : '1m0s';
      assert.equal(service.healthcheck.start_period, startPeriod, `${mode}: ${name} start period`);
      assert.equal(service.healthcheck.retries, 3);
      const sources = (service.volumes ?? []).filter(
        (mount) => mount.type === 'bind' && mount.target.startsWith('/var/www/html/')
      );
      if (mode === 'image') {
        assert.ok(
          sources.every((mount) => mount.target.endsWith('/.well-known')),
          name
        );
        assert.equal(service.build, undefined);
        assert.equal(service.environment.PANTHEON_PRODUCTION_WORKERS, 'true');
        assert.equal(service.environment.PANTHEON_MODE, 'production');
      } else {
        assert.ok(sources.some((mount) => mount.target === '/var/www/html/Common'));
        assert.equal(service.build.target, 'development');
        assert.equal(service.environment.PANTHEON_DEV_WATCH, mode === 'dev' ? 'true' : 'false');
      }
    }
    const replayMounts = ['njord', 'skadi', 'db'].map((name) =>
      data.services[`${name}.pantheon.internal`].volumes.find(
        (mount) => mount.target === '/var/lib/pantheon/replays'
      )
    );
    assert.equal(replayMounts[0]?.type, 'bind');
    assert.equal(replayMounts[1]?.source, replayMounts[0]?.source);
    assert.equal(replayMounts[0]?.read_only ?? false, false);
    assert.equal(replayMounts[1]?.read_only, true);
    assert.equal(replayMounts[2]?.source, replayMounts[0]?.source);
    assert.equal(replayMounts[2]?.read_only, true);
    assert.equal(data.services['skadi-rust.pantheon.internal'], undefined);
    if (mode !== 'image')
      assert.ok(
        data.services['skadi.pantheon.internal'].build.dockerfile.endsWith('Skadi/Dockerfile')
      );
    for (const name of [
      'datavolume02',
      'backupvolume01',
      'configvolume01',
      'gullveigstorage01',
      'grafanastorage01',
      'pfspool01',
      'pfetc01',
      'prometheusdata',
      'pgadmindata',
    ]) {
      assert.equal(data.volumes[name].name, `pantheon_${name}`);
    }
    for (const [service, profile] of [
      ['fenrir', 'e2e'],
      ['pgadmin', 'tools'],
      ['grafana', 'monitoring'],
    ]) {
      assert.deepEqual(data.services[`${service}.pantheon.internal`].profiles, [profile]);
    }
  }
  assert.equal(
    JSON.stringify(sorted(load(`${mode}-amd64`))).replaceAll('amd64', 'ARCH'),
    JSON.stringify(sorted(load(`${mode}-arm64`))).replaceAll('arm64', 'ARCH'),
    `${mode}: architecture drift`
  );
}
for (const name of ['source-production', 'local', 'production-compatibility']) {
  assertRegistryPackages(load(name), name);
  assertRestartPolicies(load(name), name);
  assertLogRotation(load(name), name);
}
for (const name of applications) {
  const env = load('source-production').services[`${name}.pantheon.internal`].environment;
  assert.equal(env.NODE_ENV, 'production');
  assert.equal(env.PANTHEON_MODE, 'production');
  assert.equal(env.PANTHEON_PRODUCTION_WORKERS, 'true');
  assert.equal(load('local').services[`${name}.pantheon.internal`].build.target, 'production');
}
assert.equal(load('local').services['reverse-proxy'].ports[0].published, '80');
assert.equal(load('local').services['reverse-proxy'].restart, 'unless-stopped');
for (const arch of ['amd64', 'arm64']) {
  const data = load(`e2e-skadi-${arch}`);
  assertRegistryPackages(data, `e2e-skadi-${arch}`);
  assertRestartPolicies(data, `e2e-skadi-${arch}`);
  assertLogRotation(data, `e2e-skadi-${arch}`);
  assert.equal(
    data.services['mimir.pantheon.internal'].environment.VITE_ENABLE_PANTHEON_ADDON,
    'true'
  );
  assert.equal(
    load(`source-${arch}`).services['mimir.pantheon.internal'].environment
      .VITE_ENABLE_PANTHEON_ADDON,
    'false'
  );
  for (const frontend of ['tyr', 'forseti', 'sigrun', 'bragi', 'skadi']) {
    assert.equal(
      data.services[`${frontend}.pantheon.internal`].environment.VITE_ENABLE_PANTHEON_ADDON,
      'false',
      `E2E: ${frontend} must retain public rollout coverage`
    );
  }
  for (const name of applications) {
    const service = data.services[`${name}.pantheon.internal`];
    const development = name === 'skadi';
    assert.equal(service.environment.NODE_ENV, development ? 'development' : 'production');
    assert.equal(service.environment.PANTHEON_MODE, development ? 'development' : 'production');
    assert.equal(service.environment.PANTHEON_PRODUCTION_WORKERS, development ? 'false' : 'true');
    assert.equal(service.environment.PANTHEON_DEV_WATCH, development ? 'true' : 'false');
    assert.deepEqual(
      service.ports,
      load(`source-${arch}`).services[`${name}.pantheon.internal`].ports
    );
  }
}
assert.equal(
  JSON.stringify(sorted(load('e2e-skadi-amd64'))).replaceAll('amd64', 'ARCH'),
  JSON.stringify(sorted(load('e2e-skadi-arm64'))).replaceAll('arm64', 'ARCH'),
  'Skadi E2E: architecture drift'
);
for (const arch of ['amd64', 'arm64'])
  assert.ok(read(`compatibility-${arch}.txt`).includes(`pantheon-frey-${arch}:`));
console.log(
  'Compose modes, architectures, ports, log rotation, restart policies, source boundaries and persistent volumes verified.'
);
