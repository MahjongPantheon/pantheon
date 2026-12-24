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

import { ReactNode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';

export function renderApp(container: HTMLElement, app: ReactNode, hasServerData: boolean) {
  // The PWA's cached HTML shell has no server markup or hydration data.
  if (hasServerData) return hydrateRoot(container, app);
  const root = createRoot(container);
  root.render(app);
  return root;
}
