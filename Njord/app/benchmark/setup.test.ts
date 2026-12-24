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

import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadAccounts } from './accounts';
import { parseConfig } from './config';
import { benchmarkErrorMessage } from './errors';

const directories: string[] = [];
afterEach(() => {
  vi.unstubAllGlobals();
  for (const directory of directories) rmSync(directory, { recursive: true, force: true });
  directories.length = 0;
});

function workspace() {
  const directory = mkdtempSync(join(tmpdir(), 'njord-benchmark-setup-'));
  directories.push(directory);
  return directory;
}

function cli(args: string[]) {
  return spawnSync(process.execPath, ['--import', 'tsx', 'app/benchmark/main.ts', ...args], {
    cwd: process.cwd(),
    encoding: 'utf8',
    timeout: 10_000,
  });
}

describe('benchmark setup diagnostics', () => {
  it('names an existing output file and preserves its contents', () => {
    const directory = workspace();
    const output = join(directory, 'existing report.jsonl');
    writeFileSync(output, 'existing measurements');
    const result = cli(['--accounts', join(directory, 'accounts.json'), '--output', output]);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('Cannot create report file');
    expect(result.stderr).toContain(output);
    expect(result.stderr).toContain('already exists');
    expect(result.stderr).toContain('new --output path');
    expect(readFileSync(output, 'utf8')).toBe('existing measurements');
  });

  it('explains an existing account file and removes only the new empty report on setup failure', () => {
    const directory = workspace();
    const accounts = join(directory, 'accounts.json');
    const output = join(directory, 'new-report.jsonl');
    writeFileSync(accounts, 'private account data');
    const result = cli(['--create-accounts', accounts, '--output', output]);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('Cannot create accounts file');
    expect(result.stderr).toContain('Reuse it with --accounts');
    expect(result.stderr).not.toContain('private account data');
    expect(readFileSync(accounts, 'utf8')).toBe('private account data');
    expect(existsSync(output)).toBe(false);
  });

  it('identifies a missing accounts file before connecting bots', () => {
    const directory = workspace();
    const accounts = join(directory, 'missing-accounts.json');
    const result = cli(['--accounts', accounts]);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('Cannot read accounts file');
    expect(result.stderr).toContain(accounts);
    expect(result.stderr).toContain('does not exist');
  });

  it('reports malformed JSON without printing credential-bearing snippets', () => {
    const directory = workspace();
    const accounts = join(directory, 'invalid-accounts.json');
    writeFileSync(accounts, '[{"authToken":"PRIVATE_TOKEN" INVALID_JSON');
    const result = cli(['--accounts', accounts]);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('not valid JSON');
    expect(result.stderr).not.toContain('PRIVATE_TOKEN');
    expect(result.stderr).not.toContain('INVALID_JSON');
  });

  it('explains when the connection ramp exceeds the load duration', () => {
    const result = cli(['--bots', '200', '--accounts', 'unused.json', '--duration', '1']);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('Reduce --ramp-ms or increase --duration');
  });

  it('reports Frey HTTP failures without logging the response body', async () => {
    const file = join(workspace(), 'new-accounts.json');
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response('PRIVATE_RESPONSE', { status: 503 }))
    );
    const error = await loadAccounts(parseConfig(['--create-accounts', file])).catch(
      (failure: unknown) => failure
    );
    expect(benchmarkErrorMessage(error)).toContain('Frey returned HTTP 503');
    expect(benchmarkErrorMessage(error)).not.toContain('PRIVATE_RESPONSE');
  });

  it('reports container DNS failures without echoing transport error details', async () => {
    const file = join(workspace(), 'new-accounts.json');
    vi.stubGlobal(
      'fetch',
      vi.fn().mockRejectedValue(new Error('PRIVATE_REQUEST', { cause: { code: 'ENOTFOUND' } }))
    );
    const error = await loadAccounts(parseConfig(['--create-accounts', file])).catch(
      (failure: unknown) => failure
    );
    expect(benchmarkErrorMessage(error)).toContain(
      'hostname lookup failed inside the benchmark container'
    );
    expect(benchmarkErrorMessage(error)).not.toContain('PRIVATE_REQUEST');
  });
});
