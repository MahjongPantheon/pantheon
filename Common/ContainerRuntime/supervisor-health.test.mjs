import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import {
  processStatus,
  readProcesses,
  supervisorConnection,
  supervisorHealth,
} from './supervisor-health.mjs';

const xml = (processes) =>
  `<?xml version='1.0'?><methodResponse><params><param><value><array><data>${processes
    .map(
      ([name, group, state]) =>
        `<value><struct>${Object.entries({ name, group, statename: state })
          .map(
            ([key, value]) =>
              `<member>\n<name>${key}</name>\n<value><string>${value}</string></value>\n</member>`
          )
          .join('')}</struct></value>`
    )
    .join('')}</data></array></value></param></params></methodResponse>`;
const running = [
  ['nginx', 'nginx', 'RUNNING'],
  ['mimir_1', 'mimir', 'RUNNING'],
  ['mimir_cron', 'mimir', 'RUNNING'],
];

test('RPC health checks every Supervisor process and fails closed on bad responses', () => {
  assert.equal(processStatus('Mimir', xml(running)), 'ready');
  for (const state of [
    'STOPPED',
    'FATAL',
    'BACKOFF',
    'EXITED',
    'STARTING',
    'STOPPING',
    'UNKNOWN',
  ]) {
    assert.notEqual(
      processStatus('Mimir', xml([...running.slice(0, 2), ['mimir_cron', 'mimir', state]])),
      'ready'
    );
  }
  for (const source of [
    '',
    xml([]),
    '<html>error</html>',
    xml(running).replace('</methodResponse>', ''),
    xml(running).replace('statename', 'bad'),
    '<?xml version="1.0"?><methodResponse><fault>failed</fault></methodResponse>',
  ]) {
    assert.equal(processStatus('Mimir', source), 'starting');
  }
});

test('RPC health ignores disabled development workers but requires watcher and cron', () => {
  const previous = {
    mode: process.env.PANTHEON_MODE,
    workers: process.env.PANTHEON_PRODUCTION_WORKERS,
  };
  try {
    process.env.PANTHEON_MODE = 'development';
    process.env.PANTHEON_PRODUCTION_WORKERS = 'false';
    const processes = [
      ['mimir_1', 'mimir', 'STOPPED'],
      ['mimir_cron', 'mimir', 'RUNNING'],
      ['development', 'development', 'RUNNING'],
    ];
    assert.equal(processStatus('Mimir', xml(processes)), 'ready');
    for (const index of [1, 2]) {
      const stopped = structuredClone(processes);
      stopped[index][2] = 'STOPPED';
      assert.equal(processStatus('Mimir', xml(stopped)), 'failed');
    }
  } finally {
    if (previous.mode === undefined) delete process.env.PANTHEON_MODE;
    else process.env.PANTHEON_MODE = previous.mode;
    if (previous.workers === undefined) delete process.env.PANTHEON_PRODUCTION_WORKERS;
    else process.env.PANTHEON_PRODUCTION_WORKERS = previous.workers;
  }
});

test('client reads the real service configuration, including authentication', () => {
  for (const service of [
    'Mimir',
    'Frey',
    'Sigrun',
    'Bragi',
    'Hugin',
    'Meili',
    'Gullveig',
    'Skirnir',
    'Hermod',
  ]) {
    const file =
      service === 'Hermod' ? 'Hermod/configs/supervisord.conf' : `${service}/supervisord.conf`;
    const source = readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8');
    const connection = supervisorConnection(source);
    assert.equal(connection.url.pathname, '/RPC2');
    assert.ok(source.includes(`127.0.0.1:${connection.url.port}`));
    if (service === 'Bragi') assert.equal(connection.auth, 'user:123456');
  }
  for (const source of [
    '',
    '[supervisorctl]\nserverurl=http://example.com:9001\n',
    '[supervisorctl]\nserverurl=https://localhost:9001\n',
  ]) {
    assert.throws(() => supervisorConnection(source));
  }
});

test('RPC failures report unready without throwing', async () => {
  assert.equal(
    await supervisorHealth('Mimir', {
      config: () => {
        throw new Error('missing');
      },
    }),
    'starting'
  );
  const config = () => '[supervisorctl]\nserverurl=http://127.0.0.1:9001\n';
  assert.equal(
    await supervisorHealth('Mimir', { config, read: async () => xml(running) }),
    'ready'
  );
  assert.equal(
    await supervisorHealth('Mimir', {
      config,
      read: async () => {
        throw new Error('refused');
      },
    }),
    'starting'
  );
});

test('HTTP RPC sends the method and authentication, and bounds errors, size and time', async () => {
  let mode = 'success';
  const server = createServer((req, res) => {
    assert.equal(req.method, 'POST');
    assert.equal(req.url, '/RPC2');
    assert.equal(
      req.headers.authorization,
      `Basic ${Buffer.from('user:secret').toString('base64')}`
    );
    let body = '';
    req.on('data', (data) => (body += data));
    req.on('end', () => {
      assert.match(body, /<methodName>supervisor.getAllProcessInfo<\/methodName>/);
      if (mode === 'stall') return;
      if (mode === 'error') {
        res.writeHead(401);
        res.end();
        return;
      }
      if (mode === 'oversized') {
        res.end('x'.repeat(129 * 1024));
        return;
      }
      if (mode === 'aborted') {
        res.writeHead(200);
        res.flushHeaders();
        res.destroy();
        return;
      }
      res.end(xml(running));
    });
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const connection = {
    url: new URL(`http://127.0.0.1:${server.address().port}/RPC2`),
    auth: 'user:secret',
  };
  try {
    assert.equal(await readProcesses(connection), xml(running));
    for (mode of ['error', 'oversized', 'aborted', 'stall']) {
      await assert.rejects(readProcesses(connection, 100));
    }
  } finally {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  }
});

test('static development services use their configured Unix socket', async () => {
  const config = readFileSync(new URL('./static-supervisord.conf', import.meta.url), 'utf8');
  assert.deepEqual(supervisorConnection(config), { socketPath: '/run/supervisor.sock' });
  const directory = mkdtempSync(join(tmpdir(), 'supervisor-health-'));
  const socketPath = join(directory, 'rpc.sock');
  const server = createServer((req, res) => {
    req.resume();
    req.on('end', () => res.end(xml(running)));
  });
  await new Promise((resolve) => server.listen(socketPath, resolve));
  try {
    assert.equal(await readProcesses({ socketPath }), xml(running));
  } finally {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
    rmSync(directory, { recursive: true, force: true });
  }
});
