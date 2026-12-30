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
import { interfaceScreen } from './utils/skadi-interface';

for (const width of [1280, 640]) {
  test(`currency buttons select shop tabs and preserve Back navigation at ${width}px`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width, height: width === 1280 ? 800 : 420 });
    await page.goto(new URL('/screen-preview?embedded=1&screen=home', process.env.SKADI_URL).href);
    await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
    const ui = canvasUi(page);
    await expect(ui.getByRole('button', { name: 'Shop', exact: true })).toHaveCount(0);
    await ui.getByRole('button', { name: /^Coins:/ }).click();
    await interfaceScreen(page, 'shop');
    const tools = ui.getByRole('tab', { name: 'Magic tools', exact: true });
    const sticks = ui.getByRole('tab', { name: 'Riichi sticks', exact: true });
    await expect(tools).toHaveAttribute('aria-selected', 'true');
    await ui.getByRole('button', { name: /^Wishing crystals:/ }).click();
    await expect(sticks).toHaveAttribute('aria-selected', 'true');
    await ui.getByRole('tab', { name: 'Tile backs', exact: true }).click();
    await ui.getByRole('button', { name: /^Coins:/ }).click();
    await expect(tools).toHaveAttribute('aria-selected', 'true');
    await ui.getByRole('button', { name: 'Back', exact: true }).click();
    await interfaceScreen(page, 'home');
    await ui.getByRole('button', { name: /^Wishing crystals:/ }).click();
    await interfaceScreen(page, 'shop');
    await expect(sticks).toHaveAttribute('aria-selected', 'true');
    await ui.getByRole('button', { name: 'Back', exact: true }).click();
    await interfaceScreen(page, 'home');
  });
}
