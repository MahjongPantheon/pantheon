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

test('Skadi renders its SVG artwork from prepared PNG image URLs', async ({ page, request }) => {
  const app = await request.get(process.env.SKADI_URL!);
  test.skip(!(await app.text()).includes('/@vite/client'), 'Uses the development table preview');
  const images: string[] = [];
  page.on('request', (imageRequest) => {
    if (imageRequest.resourceType() === 'image') images.push(imageRequest.url());
  });
  await page.goto(new URL('/__scene-tests__', process.env.SKADI_URL).href);
  await page.waitForFunction(() => !!window.__skadiSceneTest);
  await page.evaluate(() => window.__skadiSceneTest.whenIdle());
  await expect(
    canvasUi(page).getByRole('button', { name: 'Automatic sorting', exact: true })
  ).toBeVisible();
  const icons = (await canvasUi(page).all()).filter((control) =>
    /^hud-auto-.*-icon$/.test(control.name)
  );
  expect(icons).toHaveLength(4);
  expect(icons.map((icon) => icon.source)).toEqual(Array(4).fill(expect.stringMatching(/\.png$/)));
  expect(icons.every((icon) => icon.visible)).toBe(true);
  expect(images.filter((url) => new URL(url).pathname.endsWith('.svg'))).toEqual([]);
  expect(images.some((url) => new URL(url).pathname.startsWith('/__skadi_raster__/'))).toBe(true);
});
