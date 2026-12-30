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
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

const repository = fileURLToPath(new URL('../../', import.meta.url));

function run(args, options = {}) {
  const root = mkdtempSync(join(tmpdir(), 'pantheon-shortcuts-'));
  const workspace = join(root, 'workspace');
  // Exercise the real Bash scripts against a disposable checkout skeleton.
  // Environment preparation must never overwrite a developer's ignored files.
  const files = [
    'bin/pantheon',
    'bin/get_arch.sh',
    'bin/lib/tasks.sh',
    'Common/ContainerRuntime/service-tasks.sh',
    'Common/ContainerRuntime/wait-ready.sh',
    'Env/.env.e2e',
    'Database/tasks.sh',
    ...'Tyr Forseti Sigrun Bragi Frey Mimir Hugin Gullveig Meili Hermod Skirnir Njord Skadi Fenrir'
      .split(' ')
      .map((service) => `${service}/tasks.sh`),
  ];
  for (const file of files) {
    mkdirSync(join(workspace, file, '..'), { recursive: true });
    writeFileSync(join(workspace, file), readFileSync(join(repository, file)), { mode: 0o755 });
  }
  const blocked = join(root, 'blocked-runners');
  mkdirSync(blocked);
  for (const name of ['make', 'just'])
    writeFileSync(join(blocked, name), '#!/bin/sh\necho Unexpected task runner >&2\nexit 99\n', {
      mode: 0o755,
    });
  const log = join(root, 'commands.jsonl');
  const temporary = join(root, 'temporary');
  mkdirSync(temporary);
  const stub = join(root, 'command.mjs');
  writeFileSync(log, '');
  writeFileSync(
    stub,
    `
import { appendFileSync, existsSync, readFileSync, writeFileSync, writeSync } from 'node:fs';
import { spawn } from 'node:child_process';
const args = process.argv.slice(2);
const benchmarkOverride = args.filter((value, index) => args[index - 1] === '-f')
  .find(value => value.startsWith(process.env.TMPDIR + '/'));
appendFileSync(process.env.TEST_LOG, JSON.stringify({ args, mode: process.env.PANTHEON_STACK_MODE,
  env: process.env.ENV_FILENAME, tag: process.env.IMAGE_TAG, menu: process.env.COMPOSE_MENU,
  ...(benchmarkOverride ? { benchmarkOverride: JSON.parse(readFileSync(benchmarkOverride, 'utf8')) } : {}) }) + '\\n');
if (process.env.TEST_FAIL && args.join(' ').includes(process.env.TEST_FAIL)) process.exit(23);
if (args[0] === 'compose' && args.includes('config') && args.includes('--services') && process.env.TEST_EMPTY_SERVICES !== 'true') {
  const services = 'dependencies-init db.pantheon.internal redis.pantheon.internal tyr.pantheon.internal forseti.pantheon.internal sigrun.pantheon.internal bragi.pantheon.internal frey.pantheon.internal mimir.pantheon.internal hugin.pantheon.internal gullveig.pantheon.internal meili.pantheon.internal hermod.pantheon.internal skirnir.pantheon.internal njord.pantheon.internal skadi.pantheon.internal'.split(' ');
  if ((process.env.COMPOSE_PROFILES || '').split(',').includes('tools') || args.includes('*')) services.push('pgadmin.pantheon.internal');
  console.log(services.join('\\n'));
}
if (args[0] === 'runtime' && args[1] === 'image' && args[2] === 'inspect' &&
  JSON.parse(process.env.TEST_MISSING).some(suffix => args.at(-1).endsWith(suffix))) process.exit(1);
if (args[0] === 'runtime' && args[1] === 'inspect') {
  if (args.at(-1) === 'pantheon-reverse-proxy-container') process.exit(1);
  else if (args.join(' ').includes('io.pantheon.mode')) console.log(process.env.TEST_ACTUAL_MODE);
  else {
    const file = process.env.TEST_LOG + '.count';
    const count = existsSync(file) ? Number(readFileSync(file, 'utf8')) : 0;
    if (args.at(-1).startsWith('mimir.')) writeFileSync(file, String(count + 1));
    const state = count < Number(process.env.TEST_PENDING) ? (process.env.TEST_INITIAL_STATE || process.env.TEST_STATE) : process.env.TEST_STATE;
    const health = count < Number(process.env.TEST_PENDING) ? 'unhealthy' : process.env.TEST_HEALTH;
    const observations = process.env.TEST_LOG + '.observations';
    const observed = existsSync(observations) ? JSON.parse(readFileSync(observations, 'utf8')) : {};
    observed[args.at(-1)] = state + ':' + health;
    writeFileSync(observations, JSON.stringify(observed));
    if (args.at(-1).startsWith('skadi.') && Object.keys(observed).length === 13 && Object.values(observed).every(value => value === 'running:healthy')) writeFileSync(process.env.TEST_LOG + '.healthy', '');
    console.log(state + ':' + health);
  }
}
if (args[0] === 'compose' && args.includes('ps') && args.includes('-q') &&
  !JSON.parse(process.env.TEST_ABSENT).includes(args.at(-1))) console.log(args.at(-1));
if (args.includes('/var/www/html/Common/ContainerRuntime/startup-status.mjs')) {
  console.log(process.env.TEST_PHASE);
  if (process.env.TEST_PHASE === 'failed') writeFileSync(process.env.TEST_LOG + '.failed', '');
}
if (args[0] === 'compose' && args.includes('up') && args.includes('--abort-on-container-failure')) {
  const timer = setInterval(() => {
    if (existsSync(process.env.TEST_LOG + '.failed')) process.exit(23);
    if (existsSync(process.env.TEST_LOG + '.healthy')) {
      clearInterval(timer);
      setTimeout(() => process.exit(0), 200);
    }
  }, 20);
}
if (args[0] === 'compose' && args.includes('logs')) {
  writeSync(1, 'mimir: installing dependencies\\n');
  writeSync(2, 'mimir: registry retry\\n');
  if (process.env.TEST_EXIT_LOGS === 'true') process.exit(0);
  if (process.env.TEST_NESTED === 'true') spawn(process.execPath, [process.argv[1], 'log-child'], { stdio: 'inherit' });
  process.on('SIGTERM', () => { writeFileSync(process.env.TEST_LOG + '.stopped', ''); process.exit(0); });
  setInterval(() => {}, 1000);
}
if (args[0] === 'log-child') {
  writeFileSync(process.env.TEST_LOG + '.child', String(process.pid));
  process.on('SIGTERM', () => {});
  setInterval(() => {}, 1000);
}
`
  );
  const env = {
    ...process.env,
    PATH: `${blocked}:${process.env.PATH}`,
    CONTAINER_COMMAND: `${process.execPath} ${stub} runtime`,
    PANTHEON_COMPOSE_PROVIDER: `${process.execPath} ${stub} compose`,
    CONTAINER_ARCH: 'arm64',
    ENV_FILENAME: '.env.e2e',
    TEST_LOG: log,
    TEST_FAIL: options.fail ?? '',
    TEST_MISSING: JSON.stringify(options.missing ?? []),
    TEST_STATE: options.state ?? 'running',
    TEST_INITIAL_STATE: options.initialState ?? '',
    TEST_HEALTH: options.health ?? 'healthy',
    TEST_PHASE: options.phase ?? 'preparing',
    TEST_PENDING: String(options.pending ?? 0),
    TEST_NESTED: String(options.nested ?? false),
    TEST_ACTUAL_MODE: options.actualMode ?? 'source',
    TEST_ABSENT: JSON.stringify(options.absent ?? []),
    TEST_EXIT_LOGS: String(options.exitLogs ?? false),
    TEST_EMPTY_SERVICES: String(options.emptyServices ?? false),
    COMPOSE_PROFILES: options.profiles ?? '',
    COMPOSE_MENU: 'true',
    TMPDIR: temporary,
  };
  if (options.withoutEnvironment) delete env.ENV_FILENAME;
  delete env.MAKEFLAGS;
  delete env.MFLAGS;
  try {
    const result = spawnSync('bin/pantheon', args, {
      cwd: workspace,
      env,
      encoding: 'utf8',
      input: options.input ?? '',
      timeout: 30000,
    });
    const commands = readFileSync(log, 'utf8').trim().split('\n').filter(Boolean).map(JSON.parse);
    let childRunning = false;
    if (existsSync(log + '.child')) {
      const status = spawnSync('ps', ['-p', readFileSync(log + '.child', 'utf8'), '-o', 'stat='], {
        encoding: 'utf8',
      });
      childRunning = status.status === 0 && !status.stdout.trim().startsWith('Z');
    }
    return {
      ...result,
      commands,
      logsStopped: existsSync(log + '.stopped'),
      childRunning,
      temporaryDirectories: readdirSync(temporary),
    };
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}
const has = (commands, part) => commands.some(({ args }) => args.join(' ').includes(part));
const index = (commands, part) => commands.findIndex(({ args }) => args.join(' ').includes(part));

test('benchmark and its legacy task run isolated clients without starting or executing in Njord', () => {
  const options = [
    '--bots',
    '200',
    '--accounts',
    'benchmark.local/test accounts.json',
    '--think-min-ms',
    '0',
    '--think-max-ms',
    '0',
  ];
  for (const prefix of [['benchmark'], ['task', 'Njord', 'benchmark']]) {
    const result = run([...prefix, ...options]);
    assert.equal(result.status, 0, result.stderr);
    const invocation = result.commands.find(({ args }) => args.includes('njord-benchmark'));
    assert.ok(invocation, JSON.stringify(result.commands));
    const position = invocation.args.indexOf('njord-benchmark');
    assert.deepEqual(invocation.args.slice(position + 1), options);
    assert.ok(invocation.args.includes('--rm'));
    assert.ok(invocation.args.includes('--no-deps'));
    assert.ok(invocation.args.includes('-T'));
    const userIndex = invocation.args.indexOf('--user');
    assert.ok(userIndex >= 0);
    assert.equal(invocation.args[userIndex + 1], `${process.getuid()}:${process.getgid()}`);
    assert.ok(!has(result.commands, 'exec'));
    assert.ok(!has(result.commands, 'up'));
  }
  const failed = run(['benchmark', '--bots', '200'], { fail: 'run --rm --no-deps' });
  assert.equal(failed.status, 23, failed.stderr);
});

test('benchmark host overrides become Compose extra_hosts and are cleaned up on success or failure', () => {
  for (const prefix of [['benchmark'], ['task', 'Njord', 'benchmark']]) {
    for (const failure of ['', 'run --rm --no-deps']) {
      const result = run(
        [
          ...prefix,
          '--url',
          'http://njord.pantheon.local',
          '--add-host',
          'njord.pantheon.local:192.0.2.10',
          '--add-host=frey.pantheon.local=[2001:db8::10]',
          '--bots',
          '200',
          '--accounts',
          'benchmark.local/accounts.json',
        ],
        { fail: failure }
      );
      assert.equal(result.status, failure ? 23 : 0, result.stderr);
      const invocation = result.commands.find(({ args }) => args.includes('njord-benchmark'));
      assert.deepEqual(invocation.benchmarkOverride, {
        services: {
          'njord-benchmark': {
            extra_hosts: {
              'njord.pantheon.local': '192.0.2.10',
              'frey.pantheon.local': '2001:db8::10',
            },
          },
        },
      });
      assert.deepEqual(invocation.args.slice(invocation.args.indexOf('njord-benchmark') + 1), [
        '--url',
        'http://njord.pantheon.local',
        '--bots',
        '200',
        '--accounts',
        'benchmark.local/accounts.json',
      ]);
      assert.ok(!invocation.args.some((value) => value.startsWith('--add-host')));
      assert.deepEqual(result.temporaryDirectories, []);
    }
  }
});

test('invalid benchmark host mappings fail before contacting containers', () => {
  for (const args of [
    ['--add-host'],
    ['--add-host', 'missing-address'],
    ['--add-host', 'bad"host=192.0.2.1'],
    ['--add-host', 'njord=invalid-address'],
    ['--add-host', 'njord=192.0.2.1\ninjected'],
    ['--add-host', 'njord=192.0.2.1', '--add-host', 'njord=192.0.2.2'],
  ]) {
    const result = run(['benchmark', ...args]);
    assert.equal(result.status, 1, result.stderr);
    assert.match(result.stderr, /--add-host/);
    assert.deepEqual(result.commands, []);
    assert.deepEqual(result.temporaryDirectories, []);
  }
});

test('infrastructure checks select the public environment and remove temporary renders on every exit', () => {
  for (const failure of ['', 'config --format json', 'config --images', 'runtime run']) {
    const result = run(['infra-test'], { withoutEnvironment: true, fail: failure });
    assert.equal(result.status, failure ? 23 : 0, result.stderr);
    assert.ok(!result.stderr.includes('unbound variable'), result.stderr);
    assert.deepEqual(result.temporaryDirectories, []);
    const renders = result.commands.filter(({ args }) => args[0] === 'compose');
    assert.ok(renders.length > 0);
    for (const render of renders) assert.equal(render.env, '.env.e2e');
    if (!failure) {
      assert.equal(renders.filter(({ args }) => args.includes('--images')).length, 2);
      assert.ok(has(result.commands, 'runtime run'));
    }
  }
});

test('release builds use all application production stages and build before switching', () => {
  const result = run(['local-prod', 'build', 'my-release']);
  assert.equal(result.status, 0, result.stderr);
  const build = result.commands.find(
    ({ args }) =>
      args.includes('build') && args[0] === 'compose' && args.includes('frey.pantheon.internal')
  );
  assert.ok(build.args.includes('compose.build.yaml'));
  assert.equal(build.args.filter((arg) => arg.endsWith('.pantheon.internal')).length, 15);
  assert.ok(index(result.commands, 'build -t') < result.commands.indexOf(build));
  assert.ok(result.commands.indexOf(build) < index(result.commands, 'up -d'));
  const failed = run(['local-prod', 'build'], { fail: 'compose.build.yaml' });
  assert.notEqual(failed.status, 0);
  assert.ok(!has(failed.commands, 'up -d'));
});

test('local startup never falls back to latest when local images are incomplete', () => {
  const result = run(['local-prod', 'local'], { missing: ['mimir-arm64:local-production'] });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Local image unavailable/);
  assert.ok(!has(result.commands, 'pull'));
  assert.ok(!has(result.commands, 'up -d'));
});

test('registry selection pulls explicitly and preserves one release tag for every operation', () => {
  const result = run(['local-prod', 'registry', 'abc123']);
  assert.equal(result.status, 0, result.stderr);
  assert.ok(index(result.commands, 'pull') < index(result.commands, 'up -d'));
  for (const command of result.commands) {
    assert.equal(command.tag, 'abc123');
    assert.equal(command.mode, 'image');
    assert.equal(command.env, '.env.e2e');
  }
  const failed = run(['local-prod', 'registry', 'abc123'], { fail: 'pull' });
  assert.notEqual(failed.status, 0);
  assert.ok(!has(failed.commands, 'up -d'));
});

test('startup validates and initializes before creating containers, then warms both SSR services', () => {
  const result = run(['prod', 'start', 'abc123']);
  assert.equal(result.status, 0, result.stderr);
  assert.ok(
    index(result.commands, 'config --quiet') <
      index(result.commands, 'run --rm --no-deps dependencies-init')
  );
  assert.ok(
    index(result.commands, 'run --rm --no-deps dependencies-init') < index(result.commands, 'up -d')
  );
  assert.ok(index(result.commands, 'ps --all -q') < index(result.commands, 'curl --fail'));
  const warmups = result.commands.filter(({ args }) => args.join(' ').includes('curl --fail'));
  assert.equal(warmups.length, 2);
  assert.ok(warmups[0].args.includes('sigrun.pantheon.internal'));
  assert.ok(warmups[1].args.includes('bragi.pantheon.internal'));
  assert.match(result.stdout, /installing dependencies/);
  assert.match(result.stderr, /registry retry/);
  assert.equal(result.logsStopped, true);
  for (const fail of ['config --quiet', 'run --rm --no-deps dependencies-init']) {
    const failed = run(['prod', 'start'], { fail });
    assert.notEqual(failed.status, 0);
    assert.ok(!has(failed.commands, 'up -d'));
  }
});

for (const operation of ['start', 'recreate', 'restart', 'update']) {
  test(`${operation} surfaces failed preparation and never warms an unready stack`, () => {
    const result = run(['prod', operation], { health: 'unhealthy', phase: 'failed' });
    assert.notEqual(result.status, 0);
    assert.ok(!has(result.commands, 'curl --fail'));
    assert.equal(result.logsStopped, true);
  });
}

test('restart keeps containers, while recreate adopts selected images', () => {
  const restart = run(['prod', 'restart']);
  assert.equal(restart.status, 0, restart.stderr);
  assert.ok(has(restart.commands, 'restart'));
  assert.ok(!has(restart.commands, 'up -d'));
  for (const options of [{ args: ['prod', 'recreate'] }]) {
    const result = run(options.args, options);
    assert.equal(result.status, 0, result.stderr);
    assert.ok(has(result.commands, '--no-deps --force-recreate'));
  }
});

const onlineServices = ['njord.pantheon.internal', 'skadi.pantheon.internal'];
for (const shortcut of ['prod', 'prod_full']) {
  const full = shortcut === 'prod_full';
  test(`${shortcut} starts and waits for exactly its application scope`, () => {
    const result = run([shortcut, 'start', 'scope-release']);
    assert.equal(result.status, 0, result.stderr);
    const startup = result.commands.find(({ args }) => args.includes('up'));
    const inspected = result.commands
      .filter(({ args }) => args.includes('ps') && args.includes('--all'))
      .map(({ args }) => args.at(-1));
    assert.equal(new Set(inspected).size, full ? 13 : 11);
    for (const service of onlineServices) {
      assert.equal(startup.args.includes(service), full);
      assert.equal(inspected.includes(service), full);
      assert.equal(
        has(result.commands, `pantheon-${service.split('.')[0]}-arm64:scope-release`),
        full
      );
    }
    assert.ok(startup.args.includes('db.pantheon.internal'));
    assert.ok(startup.args.includes('redis.pantheon.internal'));
    const missing = run([shortcut, 'start'], { absent: onlineServices });
    assert.equal(missing.status === 0, !full, missing.stderr);
  });

  test(`${shortcut} scopes pull, restart, stop, status and logs consistently`, () => {
    for (const operation of ['pull', 'restart', 'stop', 'status', 'logs']) {
      const result = run([shortcut, operation], { exitLogs: true });
      assert.equal(result.status, 0, `${operation}: ${result.stderr}`);
      const invocation = result.commands.find(({ args }) =>
        args.includes(operation === 'status' ? 'ps' : operation)
      );
      assert.ok(invocation, operation);
      for (const service of onlineServices)
        assert.equal(invocation.args.includes(service), full, `${operation}: ${service}`);
    }
  });

  test(`${shortcut} recreate and update never operate on Redis or database containers`, () => {
    for (const operation of ['recreate', 'update']) {
      const result = run([shortcut, operation, 'new-release'], {
        missing: ['redis-arm64:new-release', 'database-arm64:new-release'],
      });
      assert.equal(result.status, 0, result.stderr);
      const startup = result.commands.find(({ args }) => args.includes('up'));
      assert.ok(startup.args.includes('--no-deps'));
      assert.ok(startup.args.includes('--force-recreate'));
      assert.equal(
        startup.args.filter((arg) => arg.endsWith('.pantheon.internal')).length,
        full ? 13 : 11
      );
      assert.ok(
        !result.commands.some(({ args }) => args.some((arg) => /redis|database/i.test(arg)))
      );
      for (const service of onlineServices) assert.equal(startup.args.includes(service), full);
    }
  });
}

test('base startup excludes online images and keeps optional profile services', () => {
  const result = run(['prod', 'start', 'base-release'], {
    missing: ['njord-arm64:base-release', 'skadi-arm64:base-release'],
    profiles: 'tools',
  });
  assert.equal(result.status, 0, result.stderr);
  const startup = result.commands.find(({ args }) => args.includes('up'));
  assert.ok(startup.args.includes('pgadmin.pantheon.internal'));
  for (const service of onlineServices) assert.ok(!startup.args.includes(service));
  for (const options of [{ emptyServices: true }, { fail: 'config --services' }]) {
    const failed = run(['prod', 'start'], options);
    assert.notEqual(failed.status, 0);
    assert.ok(!has(failed.commands, 'up -d'));
  }
});

test('base teardown selects its services while full teardown retains whole-stack cleanup', () => {
  const base = run(['prod', 'down']);
  assert.equal(base.status, 0, base.stderr);
  const teardown = base.commands.find(({ args }) => args.includes('down'));
  assert.ok(teardown.args.includes('frey.pantheon.internal'));
  assert.ok(teardown.args.includes('redis.pantheon.internal'));
  for (const service of onlineServices) assert.ok(!teardown.args.includes(service));
  assert.ok(!teardown.args.includes('--remove-orphans'));
  const full = run(['prod_full', 'down']);
  assert.equal(full.status, 0, full.stderr);
  assert.ok(has(full.commands, 'down --remove-orphans'));
});

test('waiter tolerates slow preparation, checks all services and cleans up nested log followers', () => {
  const result = run(['prod', 'start'], { pending: 1, nested: true });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.logsStopped, true);
  assert.equal(result.childRunning, false);
  assert.ok(result.commands.filter(({ args }) => args.includes('ps')).length > 11);
  for (const state of ['exited', 'restarting']) {
    const failed = run(['prod', 'start'], { state });
    assert.notEqual(failed.status, 0);
    assert.equal(failed.logsStopped, true);
  }
});

test('failed warmup is propagated before success, including the second SSR service', () => {
  for (const service of ['sigrun', 'bragi']) {
    const result = run(['prod', 'start'], { fail: `Host: ${service}.pantheon.internal` });
    assert.notEqual(result.status, 0);
    if (service === 'sigrun') assert.ok(!has(result.commands, 'Host: bragi.pantheon.internal'));
  }
});

test('development starts watchers through Compose and detached startup waits for readiness', () => {
  const result = run(['dev', '--detach']);
  assert.equal(result.status, 0, result.stderr);
  assert.ok(has(result.commands, 'up -d --build'));
  assert.ok(result.commands.every(({ args }) => !args.includes('compose.image.yaml')));
  assert.ok(!has(result.commands, 'killall'));
  assert.ok(!has(result.commands, 'curl --fail'));
  assert.ok(result.commands.some(({ args }) => args.includes('compose.local.yaml')));
});

test('attached development disables the interactive Compose shortcut menu', () => {
  const result = run(['dev']);
  assert.equal(result.status, 0, result.stderr);
  const startup = result.commands.find(({ args }) =>
    args.join(' ').includes('up --no-build --abort-on-container-failure')
  );
  assert.ok(startup);
  assert.equal(startup.menu, 'false');
  assert.ok(index(result.commands, 'create --build') < result.commands.indexOf(startup));
  assert.ok(!has(result.commands, 'logs --follow'));
  assert.match(result.stdout, /All development services are ready!/);
});

test('source compilation is rejected against an image stack', () => {
  const result = run(['source-prod', 'compile'], { actualMode: 'image' });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /requires source mode/);
  assert.ok(!has(result.commands, 'tasks.sh build'));
});

test('source compilation builds every application before recreating production workers', () => {
  const result = run(['source-prod', 'compile']);
  assert.equal(result.status, 0, result.stderr);
  const builds = result.commands.filter(({ args }) => args.join(' ').includes('tasks.sh build'));
  const prebuilts = result.commands.filter(({ args }) =>
    args.join(' ').includes('tasks.sh prebuild')
  );
  assert.equal(builds.length, 13);
  assert.equal(prebuilts.length, 13);
  const installs = result.commands.filter(({ args }) =>
    args.includes('/var/www/html/Common/ContainerRuntime/install-development.sh')
  );
  assert.equal(installs.length, 13);
  assert.ok(result.commands.indexOf(installs.at(-1)) < result.commands.indexOf(builds[0]));
  assert.ok(result.commands.indexOf(prebuilts.at(-1)) < index(result.commands, 'up -d'));
  const recreation = result.commands.find(({ args }) => args.includes('--force-recreate'));
  assert.ok(recreation.args.includes('--no-deps'));
  assert.ok(!recreation.args.includes('redis.pantheon.internal'));
  assert.ok(!recreation.args.includes('db.pantheon.internal'));
  assert.ok(result.commands.every(({ mode }) => mode === 'source'));
  const failed = run(['source-prod', 'compile'], { fail: 'tasks.sh build' });
  assert.notEqual(failed.status, 0);
  assert.ok(!has(failed.commands, 'up -d'));
  const installFailed = run(['source-prod', 'compile'], { fail: 'install-development.sh' });
  assert.notEqual(installFailed.status, 0);
  assert.ok(!has(installFailed.commands, 'tasks.sh build'));
});

test('stop includes the managed local proxy and optional tools while retaining volumes', () => {
  const result = run(['stop']);
  assert.equal(result.status, 0, result.stderr);
  assert.ok(has(result.commands, 'compose.local.yaml'));
  assert.ok(has(result.commands, 'down --remove-orphans'));
  assert.ok(!has(result.commands, '--volumes'));
});

test('missing-container and command failures propagate through Bash tasks', () => {
  const result = run(['task', 'Frey', 'typecheck'], { fail: 'exec -T' });
  assert.notEqual(result.status, 0);
  assert.ok(has(result.commands, 'exec -T --workdir /var/www/html/Frey frey.pantheon.internal'));
});

test('Skadi builds use the canonical container and the retired service is rejected', () => {
  const build = run(['task', 'Skadi', 'build', 'development']);
  assert.equal(build.status, 0, build.stderr);
  assert.ok(!has(build.commands, 'SkadiBabylon'));
  assert.ok(has(build.commands, 'exec -T --workdir /var/www/html/Skadi skadi.pantheon.internal'));
  for (const command of [
    ['task', 'SkadiBabylon', 'build'],
    ['test', 'SkadiBabylon'],
  ]) {
    const retired = run(command);
    assert.notEqual(retired.status, 0);
    assert.match(retired.stderr, /Unknown service/);
    assert.ok(!has(retired.commands, 'exec -T'));
  }
});

test('lint runs every check after failure and records the failing container output', () => {
  const result = run(['lint', 'Frey', 'Mimir'], { fail: '/Frey/tasks.sh oxlint' });
  assert.notEqual(result.status, 0);
  for (const name of ['Frey', 'Mimir']) {
    for (const action of ['oxlint', 'oxfmt', 'typecheck'])
      assert.ok(has(result.commands, `/${name}/tasks.sh ${action}`));
  }
  assert.match(result.stderr, /Failed: frey_oxlint/);
});

test('unit orchestration continues after a failed suite and verbose selects the owning task', () => {
  const result = run(['test', '--verbose', 'Frey', 'Mimir'], {
    fail: '/Frey/tasks.sh test-verbose',
  });
  assert.notEqual(result.status, 0);
  assert.ok(has(result.commands, '/Mimir/tasks.sh test-verbose'));
  const all = run(['test']);
  assert.equal(all.status, 0, all.stderr);
  assert.equal(all.commands.filter(({ args }) => args.at(-1) === 'test').length, 12);
  assert.ok(
    all.commands.some(
      ({ args }) => args.includes('/var/www/html/Skadi/tasks.sh') && args.at(-1) === 'test'
    )
  );
});

test('check runs tests after failed lint and rejects unknown services before execution', () => {
  const result = run(['check', 'Frey'], { fail: 'tasks.sh oxlint' });
  assert.notEqual(result.status, 0);
  assert.ok(has(result.commands, '/Frey/tasks.sh test'));
  const unknown = run(['lint', 'typo']);
  assert.notEqual(unknown.status, 0);
  assert.equal(unknown.commands.length, 0);
});

test('seed confirms before bootstrap and passes confirmation without changing NODE_ENV', () => {
  const denied = run(['seed'], { fail: 'tasks.sh confirm-seed' });
  assert.notEqual(denied.status, 0);
  assert.ok(!has(denied.commands, 'bootstrap-admin'));
  const accepted = run(['seed', 'tournament']);
  assert.equal(accepted.status, 0, accepted.stderr);
  assert.ok(index(accepted.commands, 'confirm-seed') < index(accepted.commands, 'bootstrap-admin'));
  assert.ok(
    has(
      accepted.commands,
      'SEED_CONFIRMED=1 su-exec user bash /var/www/html/Mimir/tasks.sh seed-tournament'
    )
  );
  assert.ok(!has(accepted.commands, 'NODE_ENV='));
});

test('destructive maintenance and imports require confirmation before any container operation', () => {
  for (const args of [
    ['maintenance', 'reset'],
    ['db', 'import'],
    ['backup', 'restore', 'abc123'],
  ]) {
    const denied = run(args, { input: 'n\n' });
    assert.notEqual(denied.status, 0);
    assert.equal(denied.commands.length, 0);
  }
});

test('database helpers run the owning Bash script even with older storage images', () => {
  const result = run(['db', 'export', '/tmp/export.tar.gz']);
  assert.equal(result.status, 0, result.stderr);
  assert.ok(has(result.commands, 'db.pantheon.internal bash -s -- export'));
  assert.ok(
    has(
      result.commands,
      'cp db.pantheon.internal:/var/lib/postgresql/export.tar.gz /tmp/export.tar.gz'
    )
  );
});

test('development readiness waits through creation and preparation and prints aligned links once', () => {
  for (const invocation of [['dev'], ['dev', '--detach']]) {
    const result = run(invocation, {
      pending: 1,
      initialState: invocation.length === 1 ? 'created' : '',
    });
    assert.equal(result.status, 0, result.stderr);
    assert.equal(
      result.stdout.split('All development services are ready!').length - 1,
      1,
      result.stdout
    );
    for (const service of ['tyr', 'sigrun', 'forseti', 'skadi'])
      assert.ok(result.stdout.includes(`http://${service}.pantheon.local/`));
    const rows = result.stdout.split('\n').filter((line) => /^(\| |\+---)/.test(line));
    assert.equal(rows.length, 8);
    assert.ok(rows.every((line) => line.length === rows[0].length));
    assert.ok(result.commands.filter(({ args }) => args.includes('ps')).length > 11);
  }
});

test('failed development creation, launch or preparation never announces readiness', () => {
  for (const options of [
    { fail: 'create --build' },
    { fail: 'up --no-build' },
    { health: 'unhealthy', phase: 'failed' },
  ]) {
    const result = run(['dev'], options);
    assert.notEqual(result.status, 0);
    assert.ok(!result.stdout.includes('All development services are ready!'));
    if (options.fail === 'create --build') assert.ok(!has(result.commands, 'ps --all -q'));
  }
});

test('Skadi E2E starts inspection and tournament notifications against an existing source stack', () => {
  const result = run(['e2e', 'skadi']);
  assert.equal(result.status, 0, result.stderr);
  const start = result.commands.find(({ args }) => args.includes('up'));
  assert.ok(start.args.includes('compose.source.yaml'));
  assert.ok(start.args.includes('compose.e2e.yaml'));
  assert.ok(start.args.includes('--no-deps'));
  assert.ok(start.args.includes('--force-recreate'));
  assert.deepEqual(
    start.args.filter((arg) => arg.endsWith('.pantheon.internal')),
    ['mimir.pantheon.internal', 'skadi.pantheon.internal']
  );
  assert.ok(!has(result.commands, 'tasks.sh build'));
  assert.ok(has(result.commands, 'ps --all -q mimir.pantheon.internal'));
  assert.ok(has(result.commands, 'ps --all -q skadi.pantheon.internal'));
  assert.ok(
    result.commands
      .filter(({ args }) => args.includes('ps') && args.includes('--all'))
      .every(({ args }) =>
        ['mimir.pantheon.internal', 'skadi.pantheon.internal'].includes(args.at(-1))
      )
  );
  for (const options of [
    { actualMode: 'image' },
    { actualMode: 'dev' },
    { absent: ['frey.pantheon.internal'] },
  ]) {
    const rejected = run(['e2e', 'skadi'], options);
    assert.notEqual(rejected.status, 0);
    assert.ok(!has(rejected.commands, 'up -d'));
  }
});
