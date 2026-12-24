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

import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { migrateReplays, replayPath } from './ReplayStorage';

const first = 'ab000000-0000-4000-8000-000000000001';
const second = 'F3000000-0000-4000-8000-000000000002';
let directory: string;
beforeEach(async () => {
  directory = await mkdtemp(join(tmpdir(), 'njord-replay-storage-'));
});
afterEach(async () => {
  await rm(directory, { recursive: true, force: true });
});

it('keeps the complete UUID filename inside its two-character prefix directory', () => {
  expect(replayPath(first, directory)).toBe(join(directory, 'ab', `${first}.json`));
  expect(replayPath(second, directory)).toBe(join(directory, 'F3', `${second}.json`));
  expect(() => replayPath('../outside', directory)).toThrow('Invalid replay identifier');
});

it('migrates flat files without changing bytes and can be run again', async () => {
  const contents = ['{"name":"雀士"}\n', '{"scores":[25000,25000,25000,25000]}\n'];
  for (const [index, id] of [first, second].entries())
    await writeFile(join(directory, `${id}.json`), contents[index]);
  await writeFile(join(directory, '.unfinished.tmp'), 'in progress');
  await writeFile(join(directory, 'unrelated.json'), '{}');
  expect(await migrateReplays(directory)).toBe(2);
  expect(await readdir(directory)).toEqual(['.unfinished.tmp', 'F3', 'ab', 'unrelated.json']);
  for (const [index, id] of [first, second].entries())
    expect(await readFile(replayPath(id, directory), 'utf8')).toBe(contents[index]);
  expect(await migrateReplays(directory)).toBe(0);
});

it('allows concurrent consumer migrations without losing files', async () => {
  for (const id of [first, second]) await writeFile(join(directory, `${id}.json`), id);
  const counts = await Promise.all([migrateReplays(directory), migrateReplays(directory)]);
  expect(counts.reduce((sum, count) => sum + count, 0)).toBe(2);
  expect(await readdir(directory)).toEqual(['F3', 'ab']);
  for (const id of [first, second])
    expect(await readFile(replayPath(id, directory), 'utf8')).toBe(id);
});

it('finishes an interrupted migration when both names contain identical bytes', async () => {
  await mkdir(dirname(replayPath(first, directory)), { recursive: true });
  await writeFile(join(directory, `${first}.json`), 'same replay');
  await writeFile(replayPath(first, directory), 'same replay');
  expect(await migrateReplays(directory)).toBe(1);
  expect(await readdir(directory)).toEqual(['ab']);
  expect(await readFile(replayPath(first, directory), 'utf8')).toBe('same replay');
});

it('preserves both copies instead of overwriting conflicting replay data', async () => {
  await mkdir(dirname(replayPath(first, directory)), { recursive: true });
  await writeFile(join(directory, `${first}.json`), 'original');
  await writeFile(replayPath(first, directory), 'different');
  await expect(migrateReplays(directory)).rejects.toThrow('Conflicting replay files');
  expect(await readFile(join(directory, `${first}.json`), 'utf8')).toBe('original');
  expect(await readFile(replayPath(first, directory), 'utf8')).toBe('different');
});
