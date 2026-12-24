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

test('native text input normalizes pasted lines and restores Unicode selections through undo', async ({
  page,
}) => {
  await page.goto(
    new URL('/screen-preview?embedded=1&screen=event-lobby', process.env.SKADI_URL).href
  );
  await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
  const field = canvasUi(page).getByLabel('Message', { exact: true });
  await field.fill('茶 café 😀');
  await field.press('Home');
  await field.press('Shift+ArrowRight');
  await page.evaluate(() => {
    const data = new DataTransfer();
    data.setData('text/plain', '\r\n\n雪');
    document.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true }));
  });
  await expect(field).toHaveValue(' 雪 café 😀');
  await field.press('Control+z');
  await expect(field).toHaveValue('茶 café 😀');
  expect((await field.snapshot())?.selection).toEqual([0, 1]);
  await field.press('Control+y');
  await expect(field).toHaveValue(' 雪 café 😀');
  await field.press('Control+a');
  const copied = await page.evaluate(() => {
    const data = new DataTransfer();
    document.dispatchEvent(new ClipboardEvent('cut', { clipboardData: data, bubbles: true }));
    return data.getData('text/plain');
  });
  expect(copied).toBe(' 雪 café 😀');
  await expect(field).toHaveValue('');
  await field.press('Control+z');
  await expect(field).toHaveValue(copied);
});
