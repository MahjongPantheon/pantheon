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

import { test as base, type Browser, type BrowserContext } from '@playwright/test';

/** Pin a rollout value in every document, including embedded authentication frames. */
async function configureAddon(context: BrowserContext, enabled: boolean) {
  await context.addInitScript((value) => {
    const configure = () => {
      const runtime = globalThis as typeof globalThis & {
        __PANTHEON_ENV__?: Record<string, string>;
      };
      runtime.__PANTHEON_ENV__ = {
        ...runtime.__PANTHEON_ENV__,
        VITE_ENABLE_PANTHEON_ADDON: String(value),
      };
    };
    configure();
    // Image builds install runtime-env.js after init scripts. Keep the explicit
    // test setting when that configuration arrives, including inside login frames.
    window.addEventListener('pantheon:environment', configure);
    document.addEventListener(
      'DOMContentLoaded',
      () => {
        configure();
        window.dispatchEvent(new Event('pantheon:environment'));
      },
      { once: true }
    );
  }, enabled);
}

export const test = base.extend<{ addonRollout: undefined; addonEnabled: boolean }>({
  addonEnabled: [true, { option: true }],
  addonRollout: [
    async ({ context, addonEnabled }, use) => {
      await configureAddon(context, addonEnabled);
      await use(undefined);
    },
    { auto: true },
  ],
});

/** Additional players and their popups receive the requested rollout value. */
export async function addonContext(
  browser: Browser,
  options?: Parameters<Browser['newContext']>[0],
  enabled = true
) {
  const context = await browser.newContext(options);
  await configureAddon(context, enabled);
  return context;
}
