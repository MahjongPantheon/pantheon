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
import { GenericSuccessResponse } from 'tsclients/proto/atoms.pb.js';
import { TournamentChanges } from '../TournamentChanges.js';
import type { ConfigService } from '../Config.js';

function fixture() {
  const config = {
    njordUrl: 'http://njord.test',
    internalQuerySecret: 'test-secret',
    pantheonAddonEnabled: true,
  } as ConfigService;
  const fetcher = vi.spyOn(globalThis, 'fetch').mockImplementation(
    async () =>
      new Response(new Uint8Array(GenericSuccessResponse.encode({ success: true })), {
        headers: { 'Content-Type': 'application/protobuf' },
      })
  );
  return { config, changes: new TournamentChanges(config), fetcher };
}

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

it('invokes Njord directly with the internal secret and no waiting request', async () => {
  const { changes, fetcher } = fixture();
  await changes.notify();
  expect(fetcher).toHaveBeenCalledWith(
    'http://njord.test/v2/common.Njord/UpdatePantheonTournaments',
    expect.objectContaining({
      method: 'POST',
      headers: expect.objectContaining({
        'X-Internal-Query-Secret': 'test-secret',
      }),
      signal: expect.any(AbortSignal),
    })
  );
});

it('retries an unavailable Njord and retains changes committed during another callback', async () => {
  vi.useFakeTimers();
  const { changes, fetcher } = fixture();
  const error = vi.spyOn(console, 'error').mockImplementation(() => {});
  const notify = vi.spyOn(changes, 'notify').mockRejectedValueOnce(new Error('Njord offline'));
  changes.notifyEventually();
  await vi.advanceTimersByTimeAsync(0);
  expect(error).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(2000);
  expect(fetcher).toHaveBeenCalledOnce();
  let release!: () => void;
  notify.mockImplementationOnce(
    () =>
      new Promise<void>((resolve) => {
        release = resolve;
      })
  );
  changes.notifyEventually();
  changes.notifyEventually();
  release();
  await vi.advanceTimersByTimeAsync(0);
  expect(fetcher).toHaveBeenCalledTimes(2);
});

it('retries a callback that was received but not accepted', async () => {
  const { changes, fetcher } = fixture();
  fetcher.mockResolvedValueOnce(
    new Response(new Uint8Array(GenericSuccessResponse.encode({ success: false })), {
      headers: { 'Content-Type': 'application/protobuf' },
    })
  );
  await expect(changes.notify()).rejects.toThrow('Njord did not accept');
});

it('keeps an absent Njord outside Mimir requests and quietly backs off retries', async () => {
  vi.useFakeTimers();
  const { changes, fetcher } = fixture();
  const error = vi.spyOn(console, 'error').mockImplementation(() => {});
  fetcher.mockRejectedValue(new Error('ECONNREFUSED'));
  changes.notifyEventually();
  await vi.advanceTimersByTimeAsync(0);
  expect(fetcher).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(2000);
  expect(fetcher).toHaveBeenCalledTimes(2);
  await vi.advanceTimersByTimeAsync(2000);
  expect(fetcher).toHaveBeenCalledTimes(2);
  await vi.advanceTimersByTimeAsync(2000);
  expect(fetcher).toHaveBeenCalledTimes(3);
  expect(error).not.toHaveBeenCalled();
  fetcher.mockImplementation(
    async () =>
      new Response(new Uint8Array(GenericSuccessResponse.encode({ success: true })), {
        headers: { 'Content-Type': 'application/protobuf' },
      })
  );
  await vi.advanceTimersByTimeAsync(8000);
  expect(fetcher).toHaveBeenCalledTimes(4);
  expect(vi.getTimerCount()).toBe(0);
});

it('makes no requests and schedules no retries when the add-on is disabled', async () => {
  vi.useFakeTimers();
  const { config, changes, fetcher } = fixture();
  Object.assign(config, { pantheonAddonEnabled: false });
  await changes.notify();
  changes.notifyEventually();
  changes.notifyEventually();
  await vi.advanceTimersByTimeAsync(60_000);
  expect(fetcher).not.toHaveBeenCalled();
  expect(vi.getTimerCount()).toBe(0);
});
