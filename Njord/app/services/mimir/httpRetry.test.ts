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
import { fetchWithBackoff, retryableRpc } from '../../../../Common/httpRetry';

it('waits exponentially through eight failures and returns the successful ninth response', async () => {
  const request = vi.fn().mockImplementation(async () => new Response('', { status: 503 }));
  request.mockImplementationOnce(async () => {
    throw new TypeError('Network failure');
  });
  const success = new Response('loaded');
  request.mockImplementationOnce(async () => new Response('', { status: 503 }));
  const sleep = vi.fn().mockImplementation(async () => {
    if (sleep.mock.calls.length === 8) request.mockResolvedValue(success);
  });
  expect(await fetchWithBackoff(request, true, sleep)).toBe(success);
  expect(request).toHaveBeenCalledTimes(9);
  expect(sleep.mock.calls.flat()).toEqual([50, 100, 200, 400, 800, 1600, 3200, 6400]);
});

it('returns only the final failure and never retries permanent errors or unsafe writes', async () => {
  const response = new Response('', { status: 500 });
  const request = vi.fn().mockResolvedValue(response);
  const sleep = vi.fn().mockResolvedValue(undefined);
  expect(await fetchWithBackoff(request, true, sleep)).toBe(response);
  expect(request).toHaveBeenCalledTimes(9);
  for (const status of [400, 401, 403, 404, 409]) {
    request.mockClear().mockResolvedValue(new Response('', { status }));
    await fetchWithBackoff(request, true, sleep);
    expect(request).toHaveBeenCalledTimes(1);
  }
  request.mockClear().mockRejectedValue(new Error('offline'));
  await expect(fetchWithBackoff(request, false, sleep)).rejects.toThrow('offline');
  expect(request).toHaveBeenCalledTimes(1);
  request.mockClear();
  await expect(fetchWithBackoff(request, true, sleep)).rejects.toThrow('offline');
  expect(request).toHaveBeenCalledTimes(9);
});

it('does not retry cancellation and keeps receipt-based mutation methods repeatable', async () => {
  const request = vi
    .fn()
    .mockRejectedValue(Object.assign(new Error('cancelled'), { name: 'AbortError' }));
  await expect(fetchWithBackoff(request, true)).rejects.toThrow('cancelled');
  expect(request).toHaveBeenCalledTimes(1);
  for (const method of [
    'GetOnlineAccount',
    'GetGamingRatings',
    'ListPantheonTournaments',
    'BuyOnlineTicket',
    'SpendOnlineTicket',
    'ClaimOnlineMessage',
    'ContributeOnlineOutfit',
    'RecordPantheonSession',
  ])
    expect(retryableRpc('https://api/v2/service/' + method)).toBe(true);
  for (const method of ['RegisterCodeAccount', 'Authorize', 'RefillOnlineCoins', 'UnknownMutation'])
    expect(retryableRpc('https://api/v2/service/' + method)).toBe(false);
});
