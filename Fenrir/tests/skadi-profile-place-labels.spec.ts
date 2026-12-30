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
import { canvasUi, expect } from './utils/skadi-canvas';

test('game statistics use numbered place labels and retain their percentages', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(new URL('/screen-preview?embedded=1&screen=profile', process.env.SKADI_URL).href);
  await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
  await page.evaluate(() => {
    window.__skadiUi.scroll('gaming-profile', 1);
    window.__skadiUi.frame();
  });
  for (const label of ['# 1: 39.6%', '# 2: 27.1%', '# 3: 20.8%', '# 4: 12.5%']) {
    await expect(canvasUi(page).getByText(label, { exact: true })).toBeVisible();
  }
});
