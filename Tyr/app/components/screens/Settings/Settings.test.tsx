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
import { createRoot, Root } from 'react-dom/client';
import { Settings } from './Settings';
import { initialState } from '../../../store/state';

vi.mock('../../../helpers/env', () => ({
  env: { urls: { forseti: 'https://admin.example.test' } },
}));
vi.mock('../../i18n', async () => {
  const { createContext } = await import('react');
  return { i18n: createContext({ _t: (message: string) => message }) };
});

describe('Settings admin panel button', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    Element.prototype.scrollIntoView = vi.fn();
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('does not show the admin panel button even for eligible users', () => {
    act(() =>
      root.render(
        <Settings
          newyear={false}
          state={{ ...initialState, canAccessAdminPanel: true }}
          dispatch={vi.fn()}
        />
      )
    );
    expect(container.textContent).not.toContain('Go to admin panel');
    expect(container.querySelector('[data-testid="tyr-home-admin-panel"]')).toBeNull();
  });
});
