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

import { describe, expect, it } from 'vitest';
import { serializeServerData } from './serializeServerData';

describe('hydration JSON serialization', () => {
  it('round-trips user content without allowing it to escape the script element', () => {
    const data = {
      description: '</script><script>window.injected = true</script><img src=x>',
      text: '<>&\u2028\u2029',
    };
    const serialized = serializeServerData(data);
    expect(serialized).not.toMatch(/[<>&\u2028\u2029]/u);
    expect(JSON.parse(serialized)).toEqual(data);
    const doc = new DOMParser().parseFromString(
      `<script>window.initialData = ${serialized};</script>`,
      'text/html'
    );
    expect(doc.querySelectorAll('script')).toHaveLength(1);
    expect(doc.querySelector('img')).toBeNull();
    expect(doc.querySelector('script')!.textContent).toBe(`window.initialData = ${serialized};`);
  });
});
