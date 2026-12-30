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

const targets = [1, 2, 5, 11, 21, 22];
const cases = {
  ru: [
    ['Собрать 1 дору', 'Выиграть с 1 дорой'],
    ['Собрать 2 доры', 'Выиграть с 2 дорами'],
    ['Собрать 5 дор', 'Выиграть с 5 дорами'],
    ['Собрать 11 дор', 'Выиграть с 11 дорами'],
    ['Собрать 21 дору', 'Выиграть с 21 дорой'],
    ['Собрать 22 доры', 'Выиграть с 22 дорами'],
  ],
  be: [
    ['Сабраць 1 дору', 'Выйграць з 1 дорай'],
    ['Сабраць 2 доры', 'Выйграць з 2 дорамі'],
    ['Сабраць 5 дор', 'Выйграць з 5 дорамі'],
    ['Сабраць 11 дор', 'Выйграць з 11 дорамі'],
    ['Сабраць 21 дору', 'Выйграць з 21 дорай'],
    ['Сабраць 22 доры', 'Выйграць з 22 дорамі'],
  ],
  en: targets.map((n) => [`Collect ${n} dora`, `Win with ${n} dora`]),
};

for (const [language, expected] of Object.entries(cases)) {
  test(`achievement nominations use correct numbers, cases and seat wording in ${language}`, async ({
    page,
    context,
  }) => {
    await context.addCookies([{ name: 'lng', value: language, url: process.env.SKADI_URL! }]);
    await page.goto(
      new URL('/screen-preview?embedded=1&screen=achievements', process.env.SKADI_URL).href
    );
    await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
    const actual = await page.evaluate(
      async ({ path, targets: counts }) => {
        const { achievementTitle } = await import(path);
        return counts.map((target) => [
          achievementTitle({ id: `dora-${target}`, target }),
          achievementTitle({ id: `hand-dora-${target}`, target }),
        ]);
      },
      { path: '/app/i18n/achievements.ts', targets }
    );
    expect(actual).toEqual(expected);
    if (language === 'en') {
      const seats = await page.evaluate(async (path) => {
        const { achievementTitle } = await import(path);
        return [1, 10].flatMap((target) =>
          [0, 1, 2, 3].map((wind) => achievementTitle({ id: `wind-${wind}-${target}`, target }))
        );
      }, '/app/i18n/achievements.ts');
      expect(seats).toEqual([
        'Win 1 game at East seat',
        'Win 1 game at South seat',
        'Win 1 game at West seat',
        'Win 1 game at North seat',
        'Win 10 games at East seat',
        'Win 10 games at South seat',
        'Win 10 games at West seat',
        'Win 10 games at North seat',
      ]);
    }
  });
}
