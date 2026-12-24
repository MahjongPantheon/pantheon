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

import { ApiService } from './api';

// These tests exercise Meili HTTP responses; no Twirp transport is involved.
vi.mock('tsclients/proto/mimir.pb', () => ({}));
vi.mock('tsclients/proto/frey.pb', () => ({}));
vi.mock('tsclients/proto/hugin.pb', () => ({}));

afterEach(() => vi.unstubAllGlobals());

describe.each(['getCountries', 'getTimezones'] as const)('%s HTTP handling', (method) => {
  it('rejects an HTTP error without consuming its body as successful data', async () => {
    const json = vi.fn().mockResolvedValue({ error: 'Unavailable' });
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 503, json }));
    await expect(new ApiService()[method]()).rejects.toThrow('HTTP 503');
    expect(json).not.toHaveBeenCalled();
  });

  it('preserves successful response data', async () => {
    const data =
      method === 'getCountries'
        ? { countries: [{ code: 'DE', name: 'Germany' }], preferredByIp: 'DE' }
        : { timezones: ['Europe/Berlin'], preferredById: 'Europe/Berlin' };
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => data }));
    await expect(new ApiService()[method]()).resolves.toEqual(data);
  });
});
