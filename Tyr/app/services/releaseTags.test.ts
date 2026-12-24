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

import { handleReleaseTag } from './releaseTags';

afterEach(() => vi.unstubAllGlobals());
it.each([
  [null, null, false],
  ['v1', null, false],
  ['v1', 'v1', false],
  ['v2', 'v1', true],
] as const)(
  'handles release %s with stored version %s',
  (release: string | null, stored: string | null, reload: boolean) => {
    const values = new Map<string, string>();
    if (stored) values.set('__releaseTag', stored);
    const refresh = vi.fn();
    vi.stubGlobal('window', {
      localStorage: {
        getItem: (key: string) => values.get(key) ?? null,
        setItem: (key: string, value: string) => values.set(key, value),
      },
      location: { reload: refresh },
    });
    const response = new Response(null, { headers: release ? { 'X-Release': release } : {} });
    expect(handleReleaseTag(response)).toBe(response);
    expect(values.get('__releaseTag') ?? null).toBe(release ?? stored);
    expect(refresh.mock.calls.length).toBe(reload ? 1 : 0);
  }
);
