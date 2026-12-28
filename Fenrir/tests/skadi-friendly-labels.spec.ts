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

import { test } from './utils/addon-test';
import { expect } from '@playwright/test';
import { interfaceControls } from './utils/skadi-interface';

for (const language of ['en', 'ru'])
  test(`friendly ongoing games remain visible and clearly labeled in ${language}`, async ({
    page,
    context,
  }) => {
    await context.addCookies([{ name: 'lng', value: language, url: process.env.SKADI_URL! }]);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 1280, height: 768 });
    await page.goto(
      new URL('/screen-preview?embedded=1&screen=watch-list', process.env.SKADI_URL).href
    );
    await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
    const prefix = '00000000-0000-4000-8000-',
      friendly = prefix + '000000000002',
      normal = prefix + '000000000000';
    for (const width of [1280, 640]) {
      await page.setViewportSize({ width, height: width === 1280 ? 768 : 420 });
      await page.evaluate(() => window.__skadiUi.frame());
      const controls = await interfaceControls(page);
      expect(controls.find((c) => c.name === 'watch-' + friendly)).toMatchObject({
        visible: true,
        enabled: true,
      });
      expect(controls.find((c) => c.name === 'watch-' + normal)).toMatchObject({
        visible: true,
        enabled: true,
      });
      const detail = controls.find((c) => c.name === 'watch-round-' + friendly)!;
      expect(detail.text).toBe(
        language === 'ru'
          ? 'Дружеская игра · Восток 3 · 2 хонба'
          : 'Friendly match · East 3 · 2 honba'
      );
      expect(controls.find((c) => c.name === 'watch-round-' + normal)?.text).not.toContain(
        language === 'ru' ? 'Дружеская' : 'Friendly'
      );
      const action = controls.find((c) => c.name === 'watch-' + friendly)!.bounds;
      expect(detail.bounds.y + detail.bounds.height).toBeLessThanOrEqual(action.y);
    }
    await page.locator('.applicationCanvas').evaluate((element) => {
      const native = element as HTMLCanvasElement & {
        skadiState(): { games: Array<{ round?: number; honba?: number }> };
        skadiApply(state: object): void;
      };
      const state = native.skadiState();
      delete state.games[2].round;
      delete state.games[2].honba;
      native.skadiApply(state);
    });
    expect(
      (await interfaceControls(page)).find((c) => c.name === 'watch-round-' + friendly)?.text
    ).toBe(language === 'ru' ? 'Дружеская игра' : 'Friendly match');
  });
