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
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import test from 'node:test';

const helper = resolve('Database/cron/backup-replays.sh');
const backup = resolve('Database/cron/backup.sh');
const tar = execFileSync('sh', ['-c', 'command -v tar'], { encoding: 'utf8' }).trim();

function fixture(run) {
  const root = mkdtempSync(join(tmpdir(), 'pantheon-replay-backup-'));
  const source = join(root, 'replay source');
  const destination = join(root, 'backups');
  const archives = join(destination, 'replays');
  const bin = join(root, 'bin');
  mkdirSync(source);
  mkdirSync(destination);
  mkdirSync(bin);
  const write = (name, content = '{"name":"雀士"}\n') => {
    mkdirSync(join(source, name, '..'), { recursive: true });
    writeFileSync(join(source, name), content);
  };
  const command = (name, body) =>
    writeFileSync(join(bin, name), `#!/bin/sh\nset -eu\n${body}\n`, { mode: 0o755 });
  const env = {
    ...process.env,
    PATH: `${bin}:${process.env.PATH}`,
    BACKUP_GIT_REMOTE: '',
    REPLAY_BACKUP_FAIL_DUMP: '',
    REPLAY_BACKUP_REAL_TAR: tar,
  };
  const archive = () => spawnSync('sh', [helper, source, archives], { env, encoding: 'utf8' });
  const snapshot = () => spawnSync('sh', [backup, destination, source], { env, encoding: 'utf8' });
  const git = (...args) =>
    execFileSync('git', ['-C', destination, ...args], { encoding: 'utf8' }).trim();
  try {
    run({ root, source, destination, archives, write, command, env, archive, snapshot, git });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

test('one gzip tar per replay folder restores complete replay paths and excludes unfinished files', () =>
  fixture(({ root, source, archives, write, archive }) => {
    write('ab/ab-first.json');
    write('F3/F3-second.json', '{"scores":[25000,25000,25000,25000]}\n');
    write('ab/.unfinished.tmp', 'partial');
    mkdirSync(join(source, '00'));
    const result = archive();
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(readdirSync(archives).sort(), ['00.tar.gz', 'F3.tar.gz', 'ab.tar.gz']);
    const restored = join(root, 'restored');
    mkdirSync(restored);
    for (const file of readdirSync(archives))
      execFileSync(tar, ['xzf', join(archives, file), '-C', restored]);
    assert.equal(
      readFileSync(join(restored, 'ab/ab-first.json'), 'utf8'),
      readFileSync(join(source, 'ab/ab-first.json'), 'utf8')
    );
    assert.equal(
      readFileSync(join(restored, 'F3/F3-second.json'), 'utf8'),
      readFileSync(join(source, 'F3/F3-second.json'), 'utf8')
    );
    assert.deepEqual(readdirSync(join(restored, 'ab')), ['ab-first.json']);
    assert.deepEqual(readdirSync(join(restored, '00')), []);
  }));

test('repeated backups retain unchanged archives, update new replays and remove obsolete folders', () =>
  fixture(({ source, archives, write, archive }) => {
    write('ab/one.json');
    write('cd/two.json');
    assert.equal(archive().status, 0);
    const original = readFileSync(join(archives, 'ab.tar.gz'));
    assert.equal(archive().status, 0);
    assert.deepEqual(readFileSync(join(archives, 'ab.tar.gz')), original);
    write('ab/three.json');
    rmSync(join(source, 'cd'), { recursive: true });
    assert.equal(archive().status, 0);
    assert.deepEqual(readdirSync(archives), ['ab.tar.gz']);
    const contents = execFileSync(tar, ['tzf', join(archives, 'ab.tar.gz')], { encoding: 'utf8' });
    assert.match(contents, /ab\/three[.]json/);
  }));

test('a missing replay mount preserves the previous archives and fails', () =>
  fixture(({ source, archives, write, archive }) => {
    write('ab/one.json');
    assert.equal(archive().status, 0);
    const original = readFileSync(join(archives, 'ab.tar.gz'));
    rmSync(source, { recursive: true });
    const result = archive();
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /Replay directory is unavailable/);
    assert.deepEqual(readFileSync(join(archives, 'ab.tar.gz')), original);
  }));

test('failed compression publishes no partial backup and cleans its staging directory', () =>
  fixture(({ archives, write, command, archive }) => {
    write('ab/one.json');
    write('cd/two.json');
    assert.equal(archive().status, 0);
    const original = readdirSync(archives).map((name) => [
      name,
      readFileSync(join(archives, name)),
    ]);
    write('ab/new.json');
    command(
      'tar',
      'for argument in "$@"; do [ "$argument" != "./cd" ] || exit 7; done\nexec "$REPLAY_BACKUP_REAL_TAR" "$@"'
    );
    assert.notEqual(archive().status, 0);
    assert.deepEqual(
      readdirSync(archives),
      original.map(([name]) => name)
    );
    for (const [name, bytes] of original)
      assert.deepEqual(readFileSync(join(archives, name)), bytes);
  }));

test('the cron backup commits replay archives alongside database dumps and skips incomplete snapshots', () =>
  fixture(({ archives, write, command, env, snapshot, git }) => {
    git('init', '-b', 'main');
    git('config', 'user.name', 'Backup test');
    git('config', 'user.email', 'backup-test@example.invalid');
    command(
      'pg_dump',
      'if [ "$REPLAY_BACKUP_FAIL_DUMP" = 1 ]; then exit 8; fi\nwhile [ "$1" != "-f" ]; do shift; done\nmkdir -p "$2"\nprintf "test dump\\n" > "$2/toc.dat"'
    );
    command('zstd', ':');
    const empty = snapshot();
    assert.equal(empty.status, 0, empty.stderr);
    assert.deepEqual(git('ls-tree', '-r', '--name-only', 'HEAD').split('\n'), [
      'frey2/toc.dat',
      'hugin/toc.dat',
      'mimir2/toc.dat',
    ]);
    write('ab/one.json');
    mkdirSync(join(archives, '.staging.interrupted'), { recursive: true });
    writeFileSync(join(archives, '.staging.interrupted/partial.tar.gz'), 'unfinished');
    const result = snapshot();
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(git('ls-tree', '-r', '--name-only', 'HEAD').split('\n'), [
      'frey2/toc.dat',
      'hugin/toc.dat',
      'mimir2/toc.dat',
      'replays/ab.tar.gz',
    ]);
    const commit = git('rev-parse', 'HEAD');
    assert.equal(snapshot().status, 0);
    assert.equal(git('rev-parse', 'HEAD'), commit);
    env.REPLAY_BACKUP_FAIL_DUMP = '1';
    assert.notEqual(snapshot().status, 0);
    assert.equal(git('rev-parse', 'HEAD'), commit);
    env.REPLAY_BACKUP_FAIL_DUMP = '';
    write('cd/two.json');
    command('tar', 'exit 9');
    assert.notEqual(snapshot().status, 0);
    assert.equal(git('rev-parse', 'HEAD'), commit);
  }));
