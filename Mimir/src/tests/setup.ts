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

import { ChildProcess, spawn } from 'child_process';
import { mkdir, rm } from 'node:fs/promises';
import { resolve as resolvePath } from 'node:path';

declare global {
  var mimirTestServer: ChildProcess | undefined;
}

export default async function setup(config: {
  collectCoverage: boolean;
  coverageDirectory: string;
}) {
  const coverageDirectory = resolvePath(config.coverageDirectory, 'server-v8');
  if (config.collectCoverage && !process.env.NO_SERVER) {
    await rm(coverageDirectory, { recursive: true, force: true });
    await mkdir(coverageDirectory, { recursive: true });
  }
  return new Promise<void>((resolve, reject) => {
    if (process.env.NO_SERVER) {
      resolve();
      return;
    }
    const child = spawn(process.execPath, ['--import', 'tsx', 'src/tests/testserver.ts'], {
      stdio: 'pipe',
      env: {
        ...process.env,
        TEST: 'true',
        NODE_V8_COVERAGE: config.collectCoverage ? coverageDirectory : '',
      },
    });
    globalThis.mimirTestServer = child;
    child.on('error', reject);
    child.on('exit', (code, signal) => {
      reject(new Error(`Test server exited before becoming ready (${signal ?? code})`));
    });
    child.stdout.on('data', (data) => {
      data
        .toString()
        .split('\n')
        .forEach((str: string) => {
          //if (process.env.NODE_ENV === 'test' && process.env.TEST_VERBOSE === 'true') {
          console.log(str);
          // }

          if (str.includes('Test server listening on port')) {
            console.log('Test server spawned successfully');
            resolve();
          }
        });
    });
    child.stderr.on('data', (data) => {
      // if (process.env.NODE_ENV === 'test' && process.env.TEST_VERBOSE === 'true') {
      console.error(data.toString());
      // }
    });
  });
}
