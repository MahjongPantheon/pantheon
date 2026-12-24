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

import { once } from 'node:events';

export default async function teardown(config: { collectCoverage: boolean }) {
  if (process.env.NO_SERVER) {
    return;
  }
  const child = globalThis.mimirTestServer;
  if (!child || child.exitCode !== null || child.signalCode !== null) {
    throw new Error('Test server is no longer running');
  }
  try {
    if (config.collectCoverage) {
      const response = await fetch('http://localhost:4301/__test__/coverage', {
        method: 'POST',
        signal: AbortSignal.timeout(10000),
      });
      if (!response.ok) {
        throw new Error(`Could not flush test server coverage: ${response.status}`);
      }
    }
  } finally {
    const exited = once(child, 'exit');
    child.kill();
    await exited;
    globalThis.mimirTestServer = undefined;
  }
}
