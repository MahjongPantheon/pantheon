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

import { vi, type MockInstance } from 'vitest';
import { ChildProcess } from 'node:child_process';
import { EventEmitter } from 'node:events';
import teardown from './teardown';

describe('Test server coverage teardown', () => {
  let child: ChildProcess;
  let fetchMock: MockInstance<typeof fetch>;

  beforeEach(() => {
    child = Object.assign(new EventEmitter(), {
      exitCode: null,
      signalCode: null,
      kill: vi.fn(() => {
        queueMicrotask(() => child.emit('exit', null, 'SIGTERM'));
        return true;
      }),
    }) as unknown as ChildProcess;
    globalThis.freyTestServer = child;
    fetchMock = vi.spyOn(globalThis, 'fetch');
  });

  afterEach(() => {
    fetchMock.mockRestore();
    globalThis.freyTestServer = undefined;
  });

  it('flushes coverage before stopping the server and waits for its exit', async () => {
    fetchMock.mockImplementation(async () => {
      expect(child.kill).not.toHaveBeenCalled();
      return new Response(null, { status: 204 });
    });

    await teardown({ collectCoverage: true });

    expect(fetchMock).toHaveBeenCalledWith(
      'http://localhost:4304/__test__/coverage',
      expect.objectContaining({ method: 'POST' })
    );
    expect(child.kill).toHaveBeenCalledTimes(1);
    expect(globalThis.freyTestServer).toBeUndefined();
  });

  it('stops the server without requesting coverage for a normal Vitest run', async () => {
    await teardown({ collectCoverage: false });

    expect(fetchMock).not.toHaveBeenCalled();
    expect(child.kill).toHaveBeenCalledTimes(1);
  });

  it('stops the server and reports a failed coverage flush', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 500 }));

    await expect(teardown({ collectCoverage: true })).rejects.toThrow(
      'Could not flush test server coverage: 500'
    );

    expect(child.kill).toHaveBeenCalledTimes(1);
    expect(globalThis.freyTestServer).toBeUndefined();
  });

  it('reports when the test server has already exited', async () => {
    Object.assign(child, { exitCode: 1 });

    await expect(teardown({ collectCoverage: true })).rejects.toThrow(
      'Test server is no longer running'
    );

    expect(fetchMock).not.toHaveBeenCalled();
  });
});
