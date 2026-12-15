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
