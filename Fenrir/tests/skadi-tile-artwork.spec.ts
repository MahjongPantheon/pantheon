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

test('tile values use one atlas with all 34 original cells', async ({ page, request }) => {
  const url = new URL('/__scene-tests__', process.env.SKADI_URL).href;
  test.skip(
    !(await (await request.get(url)).text()).includes('/@vite/client'),
    'Development inspection required'
  );
  const images: string[] = [];
  page.on('request', (entry) => {
    if (entry.resourceType() === 'image') images.push(new URL(entry.url()).pathname);
  });
  await page.goto(url);
  await page.waitForFunction(() => !!(window as any).__skadiSceneTest);
  await page.evaluate(() => (window as any).__skadiSceneTest.whenIdle());
  expect(images.filter((path) => path.includes('/tiles/tile-values-'))).toEqual([
    '/assets/tiles/tile-values-original.png',
  ]);
  expect(
    images.some((path) =>
      /\/(MAN_\d|PIN_\d|SOU_\d|TON|NAN|SHA|PEI|HAKU|HATSU|CHUN)\.avif$/.test(path)
    )
  ).toBe(false);
  const scene = await page.evaluate(() => (window as any).__skadiSceneTest.inspect());
  expect(scene.tileArtwork).toBe('original');
  expect(new URL(scene.tileAtlas).pathname).toBe('/assets/tiles/tile-values-original.png');
  const atlas = await (await request.get(scene.tileAtlas)).body();
  expect([atlas.readUInt32BE(16), atlas.readUInt32BE(20)]).toEqual([1856, 1660]);
});
