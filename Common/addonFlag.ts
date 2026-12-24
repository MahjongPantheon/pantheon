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

export const environmentChangedEvent = 'pantheon:environment';

/** Presentation rollout only; authentication and authorization stay on the server. */
export function pantheonAddonEnabled(buildValue: unknown) {
  const runtime = (
    globalThis as typeof globalThis & {
      __PANTHEON_ENV__?: { VITE_ENABLE_PANTHEON_ADDON?: unknown };
    }
  ).__PANTHEON_ENV__;
  return (runtime?.VITE_ENABLE_PANTHEON_ADDON ?? buildValue) === 'true';
}

export function subscribeToEnvironment(notify: () => void) {
  globalThis.addEventListener?.(environmentChangedEvent, notify);
  return () => globalThis.removeEventListener?.(environmentChangedEvent, notify);
}
