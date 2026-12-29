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

test('wind-seat nominations use game wording with singular and plural targets', async ({
  page,
  context,
}) => {
  await context.addCookies([{ name: 'lng', value: 'en', url: process.env.SKADI_URL! }]);
  await page.goto(
    new URL('/screen-preview?embedded=1&screen=achievements', process.env.SKADI_URL).href
  );
  await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
  const titles = await page.evaluate(async (path) => {
    const { achievementTitle } = await import(path);
    return [1, 10].flatMap((target) =>
      [0, 1, 2, 3].map((wind) => achievementTitle({ id: `wind-${wind}-${target}`, target }))
    );
  }, '/app/i18n/achievements.ts');
  expect(titles).toEqual([
    'Win 1 game at East seat',
    'Win 1 game at South seat',
    'Win 1 game at West seat',
    'Win 1 game at North seat',
    'Win 10 games at East seat',
    'Win 10 games at South seat',
    'Win 10 games at West seat',
    'Win 10 games at North seat',
  ]);
});
