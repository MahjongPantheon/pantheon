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

import { act } from 'react';
import { componentHarness } from '../../../tests/componentHarness';
import { FourSidedScreen } from './FourSidedScreen';

const view = componentHarness();
it('reports current dimensions to the current callback and releases observers', () => {
  let resize!: () => void;
  const disconnect = vi.fn();
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(callback: () => void) {
        resize = callback;
      }
      observe = vi.fn();
      disconnect = disconnect;
    }
  );
  let width = 200;
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
    () => ({ width, height: 100 }) as DOMRect
  );
  const first = vi.fn(),
    second = vi.fn();
  const tree = (callback: typeof first) => (
    <FourSidedScreen
      sideUp={<></>}
      sideLeft={<></>}
      sideDown={<></>}
      sideRight={<></>}
      center={<></>}
      onDimensionChange={callback}
    />
  );
  view.render(tree(first));
  expect(first).toHaveBeenLastCalledWith({ width: 200, height: 100 });
  view.render(tree(second));
  width = 300;
  act(() => resize());
  expect(second).toHaveBeenLastCalledWith({ width: 300, height: 100 });
  expect(first).toHaveBeenCalledTimes(1);
  view.unmount();
  expect(disconnect).toHaveBeenCalledTimes(2);
  act(() => window.dispatchEvent(new Event('resize')));
  expect(second).toHaveBeenCalledTimes(2);
});
