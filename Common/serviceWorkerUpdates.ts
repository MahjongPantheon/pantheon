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

// Keep long-running and resumed PWA tabs in sync with production deployments.
// registerType: 'autoUpdate' reloads clients once the new worker is activated.
export function watchServiceWorkerUpdates(registration: ServiceWorkerRegistration | undefined) {
  if (!registration) {
    return;
  }

  let checking = false;
  const check = async () => {
    if (checking || registration.installing || !navigator.onLine || document.hidden) {
      return;
    }

    checking = true;
    try {
      await registration.update();
    } catch {
      // Offline, unavailable server, or deployment in progress: retry next time.
    } finally {
      checking = false;
    }
  };

  void check();
  window.setInterval(() => void check(), 5 * 60 * 1000);
  window.addEventListener("online", () => void check());
  document.addEventListener("visibilitychange", () => void check());
}
