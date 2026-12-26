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
import test from 'node:test';

const installer = fileURLToPath(new URL('../tools/install-wasm-tools.sh', import.meta.url));
const versions = { 'wasm-pack': 'v0.15.1', 'wasm-bindgen': '0.2.130' };
const binaries = ['wasm-pack', 'wasm-bindgen', 'wasm-bindgen-test-runner', 'wasm2es6js'];
const releases = {
  amd64: {
    target: 'x86_64-unknown-linux-musl',
    checksums: [
      '410101009739b9d01c7d5affaaad6e9c9a24b4cba6791a4805db8e89b9bf7af2',
      '9687f3bb551b9f66f37ed32a40d7913a00f7962db653054e56857bc306c3227f',
    ],
  },
  arm64: {
    target: 'aarch64-unknown-linux-musl',
    checksums: [
      '7004853c7925ae1984033b5f25866ec604bbc921ef956d5e6c5595bc5af6d30c',
      '99ffc93ce80081b91632e2b539b782821a8f3439ab0fddc645287462b2f55d3d',
    ],
  },
};

function fixture(t, arch = 'amd64') {
  const directory = mkdtempSync(join(tmpdir(), 'skadi-wasm-tools-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const mocks = join(directory, 'mocks');
  const destination = join(directory, 'installed');
  const staging = join(directory, 'staging');
  for (const path of [mocks, destination, staging]) mkdirSync(path);
  writeFileSync(join(destination, 'cargo'), 'Rust proxy must survive installation');
  writeFileSync(join(destination, 'wasm-pack'), 'existing wasm-pack');
  const target = releases[arch].target;
  for (const [tool, version] of Object.entries(versions)) {
    const root = `${tool}-${version}-${target}`;
    mkdirSync(join(directory, root));
    for (const binary of tool === 'wasm-pack' ? [tool] : binaries.slice(1)) {
      writeFileSync(join(directory, root, binary), `#!/bin/sh\necho '${binary}:${target}'\n`);
    }
    const tar = spawnSync('tar', [
      '-czf',
      join(directory, `${root}.tar.gz`),
      '-C',
      directory,
      root,
    ]);
    assert.equal(tar.status, 0, tar.stderr.toString());
  }
  const mock = (name, body) =>
    writeFileSync(join(mocks, name), `#!/usr/bin/env node\n${body}\n`, { mode: 0o755 });
  mock(
    'curl',
    `const fs = require('node:fs');
const args = process.argv.slice(2);
const url = args.at(-1);
fs.appendFileSync(process.env.DOWNLOAD_LOG, url + '\\n');
if (process.env.FAIL_DOWNLOAD === 'yes' && url.includes('/wasm-bindgen/releases/')) process.exit(22);
fs.copyFileSync(process.env.FIXTURES + '/' + url.split('/').at(-1), args[args.indexOf('--output') + 1]);`
  );
  mock(
    'sha256sum',
    `const fs = require('node:fs');
fs.writeFileSync(process.env.CHECKSUM_LOG, fs.readFileSync(0));
process.exit(process.env.FAIL_CHECKSUM === 'yes' ? 1 : 0);`
  );
  mock('cargo', `throw new Error('Source compilation must not be used as a fallback');`);
  const env = {
    ...process.env,
    PATH: `${mocks}:${process.env.PATH}`,
    TMPDIR: staging,
    FIXTURES: directory,
    DOWNLOAD_LOG: join(directory, 'downloads.log'),
    CHECKSUM_LOG: join(directory, 'checksums.log'),
  };
  return {
    destination,
    env,
    run: (architecture = arch, overrides = {}) =>
      spawnSync('/bin/sh', [installer, architecture, destination], {
        env: { ...env, ...overrides },
        encoding: 'utf8',
      }),
    assertUnchanged: () => {
      assert.equal(readFileSync(join(destination, 'wasm-pack'), 'utf8'), 'existing wasm-pack');
      assert.deepEqual(readdirSync(destination).sort(), ['cargo', 'wasm-pack']);
    },
    assertCleaned: () => assert.deepEqual(readdirSync(staging), []),
  };
}

for (const [arch, { target, checksums }] of Object.entries(releases)) {
  test(`installs the official static ${arch} CLI releases without replacing Rust proxies`, (t) => {
    const setup = fixture(t, arch);
    const result = setup.run();
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(
      readFileSync(setup.env.DOWNLOAD_LOG, 'utf8').trim().split('\n'),
      Object.entries(versions).map(
        ([tool, version]) =>
          `https://github.com/wasm-bindgen/${tool}/releases/download/${version}/${tool}-${version}-${target}.tar.gz`
      )
    );
    assert.deepEqual(
      readFileSync(setup.env.CHECKSUM_LOG, 'utf8')
        .trim()
        .split('\n')
        .map((line) => line.split(' ')[0]),
      checksums
    );
    for (const binary of binaries) {
      const command = spawnSync(join(setup.destination, binary), [], { encoding: 'utf8' });
      assert.equal(command.status, 0, command.stderr);
      assert.equal(command.stdout.trim(), `${binary}:${target}`);
    }
    assert.equal(
      readFileSync(join(setup.destination, 'cargo'), 'utf8'),
      'Rust proxy must survive installation'
    );
    setup.assertCleaned();
  });
}

for (const failure of ['FAIL_DOWNLOAD', 'FAIL_CHECKSUM']) {
  test(`${failure} leaves installed tools unchanged and removes temporary downloads`, (t) => {
    const setup = fixture(t);
    const result = setup.run('amd64', { [failure]: 'yes' });
    assert.notEqual(result.status, 0);
    setup.assertUnchanged();
    setup.assertCleaned();
  });
}

test('unsupported architectures fail before downloading or installing tools', (t) => {
  const setup = fixture(t);
  const result = setup.run('riscv64');
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Unsupported Wasm tooling architecture/);
  assert.equal(existsSync(setup.env.DOWNLOAD_LOG), false);
  setup.assertUnchanged();
  setup.assertCleaned();
});

test('preinstalled bindgen matches the locked Rust crate version', () => {
  const script = readFileSync(installer, 'utf8');
  const lock = readFileSync(new URL('../Cargo.lock', import.meta.url), 'utf8');
  const version = script.match(/^wasm_bindgen_version=(\S+)$/m)?.[1];
  assert.ok(version);
  assert.equal(lock.match(/name = "wasm-bindgen"\nversion = "([^"]+)"/)?.[1], version);
});
