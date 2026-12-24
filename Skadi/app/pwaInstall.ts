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

import { i18n } from './i18n';

type InstallPrompt = Event & {
  prompt(): Promise<unknown>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
};

const displayMode = matchMedia(
  '(display-mode: standalone), (display-mode: fullscreen), (display-mode: minimal-ui)'
);
const listeners = new Set<() => void>();
let deferredPrompt: InstallPrompt | undefined;
let installed = false;
let prompting = false;
const notify = () => listeners.forEach((listener) => listener());

// Capture the prompt before Wasm and artwork preparation finish.
window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  deferredPrompt = event as InstallPrompt;
});
window.addEventListener('appinstalled', () => {
  installed = true;
  deferredPrompt = undefined;
  notify();
});
displayMode.addEventListener('change', notify);

export function applicationInstallation() {
  return {
    installed:
      installed ||
      displayMode.matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true,
    title: i18n._t('Install application'),
  };
}

export function onApplicationInstallationChange(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export async function installApplication() {
  if (prompting || applicationInstallation().installed) return;
  const instructions = () =>
    alert(
      i18n._t(
        'Open your browser’s Share or main menu, then choose “Add to Home Screen” or “Install app”.'
      )
    );
  const prompt = deferredPrompt;
  if (!prompt) {
    instructions();
    return;
  }
  // Browsers allow each captured event to be prompted only once.
  deferredPrompt = undefined;
  prompting = true;
  try {
    await prompt.prompt();
    await prompt.userChoice;
  } catch {
    instructions();
  } finally {
    prompting = false;
  }
}
