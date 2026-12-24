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

import { vi } from 'vitest';
import { Repository } from '../src/services/Repository.js';
import { sendStats } from './send_stats.js';

const repo = {
  config: { huginUrl: 'http://hugin.test' },
  em: {
    count: async () => 3,
    execute: async () => [{ cnt: 2 }],
    getKnex: () => ({ raw: (query: string) => query }),
  },
} as unknown as Repository;

afterEach(() => vi.restoreAllMocks());

it('publishes all metrics with a request deadline', async () => {
  const transport = vi
    .spyOn(globalThis, 'fetch')
    .mockResolvedValue(new Response(null, { status: 204 }));
  expect(await sendStats(repo)).toBe(6);
  expect(transport).toHaveBeenCalledWith(
    'http://hugin.test/addMetric',
    expect.objectContaining({
      method: 'post',
      signal: expect.any(AbortSignal),
    })
  );
  expect(JSON.parse(transport.mock.calls[0][1]!.body as string)).toHaveLength(6);
});

it('reports rejected metrics requests as failed executions', async () => {
  vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('Unavailable', { status: 503 }));
  await expect(sendStats(repo)).rejects.toThrow('HTTP 503');
});
