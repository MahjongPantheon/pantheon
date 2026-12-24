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
import { createRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { usePantheonAddon } from './pantheonAddon';
import { environmentChangedEvent, pantheonAddonEnabled } from '../../../Common/addonFlag';

const Probe = () => <span>{usePantheonAddon() ? 'enabled' : 'disabled'}</span>;
let root: Root;
let container: HTMLDivElement;
beforeEach(() => {
  vi.stubEnv('VITE_ENABLE_PANTHEON_ADDON', undefined);
  vi.stubGlobal('__PANTHEON_ENV__', undefined);
  container = document.createElement('div');
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it.each([undefined, '', 'false', 'off', '0', 'TRUE', true])('defaults to off for %s', (value) => {
  expect(pantheonAddonEnabled(value)).toBe(false);
  act(() => root.render(<Probe />));
  expect(container.textContent).toBe('disabled');
  expect(renderToString(<Probe />)).toContain('disabled');
});

it('updates a mounted view when public runtime configuration arrives later', () => {
  act(() => root.render(<Probe />));
  expect(container.textContent).toBe('disabled');
  act(() => {
    vi.stubGlobal('__PANTHEON_ENV__', { VITE_ENABLE_PANTHEON_ADDON: 'true' });
    window.dispatchEvent(new Event(environmentChangedEvent));
  });
  expect(container.textContent).toBe('enabled');
  expect(renderToString(<Probe />)).toContain('enabled');
  act(() => {
    vi.stubGlobal('__PANTHEON_ENV__', { VITE_ENABLE_PANTHEON_ADDON: 'false' });
    window.dispatchEvent(new Event(environmentChangedEvent));
  });
  expect(container.textContent).toBe('disabled');
});

it('accepts explicit build-time opt-in and lets runtime false override it', () => {
  vi.stubEnv('VITE_ENABLE_PANTHEON_ADDON', 'true');
  act(() => root.render(<Probe />));
  expect(container.textContent).toBe('enabled');
  vi.stubGlobal('__PANTHEON_ENV__', { VITE_ENABLE_PANTHEON_ADDON: 'false' });
  expect(renderToString(<Probe />)).toContain('disabled');
});
