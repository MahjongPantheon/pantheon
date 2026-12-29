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

for (const [language, expected] of [
  ['jp', ['三色同順', '自風：東', '自風：南', '自風：西', '自風：北']],
  ['cn', ['三色同顺', '自风：东', '自风：南', '自风：西', '自风：北']],
  ['ko', ['삼색동순', '자풍: 동', '자풍: 남', '자풍: 서', '자풍: 북']],
  ['de', ['Sanshoku', 'Sitzwind: Ost', 'Sitzwind: Süd', 'Sitzwind: West', 'Sitzwind: Nord']],
] as const) {
  test(`Sanshoku and seat winds have the correct labels in ${language} (#1045)`, async ({
    page,
    context,
  }) => {
    await context.addCookies([{ name: 'lng', value: language, url: process.env.SKADI_URL! }]);
    await page.goto(
      new URL('/screen-preview?embedded=1&screen=achievements', process.env.SKADI_URL).href
    );
    await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
    const names = await page.evaluate(async (path) => {
      const { yakuName } = await import(path);
      return ['31', '46', '47', '48', '49'].map(yakuName);
    }, '/app/gui/overlay/components/roundYaku.ts');
    expect(names).toEqual(expected);
  });
}
