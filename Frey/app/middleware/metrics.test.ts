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

import type { IncomingMessage } from 'node:http';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { metrics } from './metrics';

vi.mock('../helpers/env', () => ({ env: { huginUrl: 'http://hugin.test' } }));

describe('Frey request metrics', () => {
  const fetchMock = vi.fn<typeof fetch>();
  const request = { url: '/v2/common.Frey/GetPersonalInfo' } as IncomingMessage;
  const context = {} as Parameters<ReturnType<typeof metrics>>[1];
  const result = { statusCode: 200, headers: {}, body: 'completed response' };

  beforeEach(() => {
    vi.useFakeTimers();
    fetchMock.mockReset().mockImplementation(async () => new Response('ok'));
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.clearAllTimers();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('returns results while telemetry is stalled and coalesces further samples', async () => {
    let finish!: (response: Response) => void;
    fetchMock.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        })
    );
    const middleware = metrics();
    await expect(middleware(request, context, async () => result)).resolves.toBe(result);
    expect(fetchMock).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(100);
    for (let index = 0; index < 1000; index++) {
      await expect(middleware(request, context, async () => result)).resolves.toBe(result);
    }
    await vi.advanceTimersByTimeAsync(2000);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    finish(new Response('ok'));
    await vi.advanceTimersByTimeAsync(100);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(JSON.parse(fetchMock.mock.calls[1][1]?.body as string)).toHaveLength(1);
  });

  it('ignores telemetry rejection and preserves the existing payload', async () => {
    fetchMock.mockRejectedValueOnce(new Error('Hugin unavailable'));
    await expect(
      metrics()(request, context, async () => {
        await vi.advanceTimersByTimeAsync(25);
        return result;
      })
    ).resolves.toBe(result);
    await vi.advanceTimersByTimeAsync(2000);
    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe('http://hugin.test/addMetric');
    expect(JSON.parse(options?.body as string)).toEqual([
      { m: 'method_exec_duration_GetPersonalInfo', s: 'frey', v: 25 },
    ]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('propagates business errors without exporting a success metric', async () => {
    const error = new Error('Authentication failed');
    await expect(
      metrics()(request, context, async () => {
        throw error;
      })
    ).rejects.toBe(error);
    await vi.advanceTimersByTimeAsync(2000);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
