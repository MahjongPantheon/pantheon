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

const key = 'skadi.zenMode';
const listeners = new Set<() => void>();
let memory = typeof document !== 'undefined' && document.documentElement.dataset.zenMode === 'true';
let memoryOnly = false;
// Let input finish before rebuilding a scene or disposing the clicked controls.
const notify = () =>
  queueMicrotask(() => {
    for (const listener of listeners) listener();
  });

/** Local presentation override; never rewrites saved artwork, cosmetics or audio choices. */
export function zenMode() {
  if (memoryOnly) return memory;
  try {
    memory = localStorage.getItem(key) === 'true';
  } catch {
    /* Retain the preference read by the HTML bootstrap when storage becomes unavailable. */
  }
  return memory;
}

const reflectBootstrap = (enabled: boolean) => {
  if (typeof document !== 'undefined') document.documentElement.dataset.zenMode = String(enabled);
};
reflectBootstrap(zenMode());

export function setZenMode(enabled: boolean) {
  memory = enabled;
  try {
    localStorage.setItem(key, String(enabled));
    memoryOnly = false;
  } catch {
    memoryOnly = true;
  }
  reflectBootstrap(enabled);
  notify();
}

export function onZenMode(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

if (typeof window !== 'undefined')
  window.addEventListener('storage', (event) => {
    if (event.key === key || event.key === null) {
      reflectBootstrap(zenMode());
      notify();
    }
  });
