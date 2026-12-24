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

// @vitest-environment node
import { renderToString } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { Isomorphic } from './isomorphic';
import { useIsomorphicState } from './useIsomorphicState';

it.each([false, 0, '', null])('renders preloaded %s without starting a request', (value) => {
  const effect = vi.fn();
  function Content() {
    const [data] = useIsomorphicState('Loading', 'event', effect, []);
    return <output>{JSON.stringify(data)}</output>;
  }
  expect(
    renderToString(
      <Isomorphic.Provider value={{ event: value }}>
        <Content />
      </Isomorphic.Provider>
    )
  ).toBe(renderToString(<output>{JSON.stringify(value)}</output>));
  expect(effect).not.toHaveBeenCalled();
});

it('reports a missing server loader instead of silently starting work during rendering', () => {
  function Content() {
    useIsomorphicState(null, 'missing', async () => 'value', []);
    return null;
  }
  expect(() => renderToString(<Content />)).toThrow('Missing SSR data loader for missing');
});
