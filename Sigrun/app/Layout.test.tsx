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

import { StrictMode } from 'react';
import { renderToString } from 'react-dom/server';
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Layout } from './Layout';

const { analytics, storage } = vi.hoisted(() => ({
  analytics: { trackView: vi.fn() },
  storage: { getPersonId: () => null, getTheme: () => 'day', getDimmed: () => false },
}));
const i18n = { _t: (text: string) => text };
vi.mock('./hooks/api', () => ({
  useApi: () => ({}),
  ApiProvider: ({ children }: React.PropsWithChildren) => children,
}));
vi.mock('./hooks/analytics', () => ({
  useAnalytics: () => analytics,
  AnalyticsProvider: ({ children }: React.PropsWithChildren) => children,
}));
vi.mock('./hooks/storage', () => ({
  useStorage: () => storage,
  StorageProvider: ({ children }: React.PropsWithChildren) => children,
}));
vi.mock('./hooks/i18n', () => ({
  useI18n: () => i18n,
  I18nProvider: ({ children }: React.PropsWithChildren) => children,
}));
vi.mock('./hooks/useIsomorphicState', () => ({ useIsomorphicState: () => [null] }));
vi.mock('./components/AppHeader', () => ({ AppHeader: () => null }));
vi.mock('./components/AppFooter', () => ({ AppFooter: () => null }));
vi.mock('./components/MainMenu', () => ({ MainMenu: () => null }));
vi.mock('./components/AddOnlineReplayModal', () => ({ AddOnlineReplayModal: () => null }));
vi.mock('./helpers/fontLoader', () => ({ fontLoader: vi.fn() }));
vi.mock('wouter', () => ({ useRoute: () => [false, null] }));

beforeEach(() => {
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('registers each navigation listener once in StrictMode and removes it on unmount', () => {
  const view = render(
    <StrictMode>
      <Layout>
        <div>Content</div>
      </Layout>
    </StrictMode>
  );
  analytics.trackView.mockClear();
  for (const type of ['popstate', 'pushState', 'replaceState'])
    act(() => window.dispatchEvent(new Event(type)));
  expect(analytics.trackView).toHaveBeenCalledTimes(3);
  view.unmount();
  analytics.trackView.mockClear();
  for (const type of ['popstate', 'pushState', 'replaceState'])
    window.dispatchEvent(new Event(type));
  expect(analytics.trackView).not.toHaveBeenCalled();
});

it.each([
  { date: new Date(2026, 11, 20, 12), decorated: false },
  { date: new Date(2026, 11, 21, 12), decorated: true },
  { date: new Date(2026, 11, 31, 12), decorated: true },
  { date: new Date(2027, 0, 1, 12), decorated: true },
  { date: new Date(2027, 0, 9, 12), decorated: true },
  { date: new Date(2027, 0, 10, 12), decorated: false },
  { date: new Date(2027, 5, 25, 12), decorated: false },
])('uses the current holiday date in SSR and the browser ($date)', ({ date, decorated }) => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(date);
  const layout = (
    <Layout>
      <div>Content</div>
    </Layout>
  );

  // Render the same imported Layout at different dates, as a long-lived SSR worker does.
  const server = document.createElement('div');
  server.innerHTML = renderToString(layout);
  expect(server.querySelector('main')!.classList.contains('newyear')).toBe(decorated);

  const view = render(layout);
  expect(view.getByRole('main').classList.contains('newyear')).toBe(decorated);
});
