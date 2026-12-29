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
import { interfaceControls } from './utils/skadi-interface';
import type { Page } from '@playwright/test';

test.use({ viewport: { width: 1280, height: 800 } });

async function setPoints(page: Page, rating: number) {
  await page.evaluate(async (value) => {
    const path = '/app/testing/sceneInspection.ts';
    const scene = (await import(path)).currentScene();
    const state = scene.state();
    state.account.rating.rating = value;
    state.profile.rating.rating = value;
    state.profile.rankMin = 300.125;
    state.profile.rankMax = 18000.875;
    scene.client.update(JSON.stringify(state), performance.now());
  }, rating);
}
const text = async (page: Page, name: string) =>
  (await interfaceControls(page)).find((control) => control.name === name)?.text;

for (const language of ['en', 'ru'] as const) {
  test(`point displays use integers in ${language} and after changing language`, async ({
    page,
    context,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await context.addCookies([
      { name: 'lng', value: language, domain: process.env.COOKIE_DOMAIN!, path: '/' },
    ]);
    await page.goto(
      new URL('/screen-preview?embedded=1&screen=profile', process.env.SKADI_URL).href
    );
    await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
    for (const current of [language, language === 'en' ? 'ru' : 'en']) {
      const separator = current === 'en' ? ',' : '\u00a0';
      await setPoints(page, 12345.875);
      await expect.poll(() => text(page, 'player-rating')).toBe(`12${separator}346 RP`);
      await expect.poll(() => text(page, 'profile-rank')).toContain(`12${separator}346 RP`);
      await expect.poll(() => text(page, 'profile-rank-min')).toBe('300 RP');
      await expect.poll(() => text(page, 'profile-rank-max')).toBe(`18${separator}001 RP`);
      // Formatting must not round the server-owned state or gauge input.
      expect(
        (await interfaceControls(page)).find((control) => control.name === 'profile-rating-gauge')
          ?.metadata?.value
      ).toBe(12345.875);
      expect(
        await page.evaluate(async () => {
          const path = '/app/testing/sceneInspection.ts';
          return (await import(path)).currentScene().state().account.rating.rating;
        })
      ).toBe(12345.875);
      await setPoints(page, 567.125);
      await expect.poll(() => text(page, 'player-rating')).toBe('567 RP');
      await expect.poll(() => text(page, 'profile-rank')).toContain('567 RP');

      if (current === language) {
        const ui = canvasUi(page);
        await ui
          .getByRole('button', { name: current === 'en' ? 'Settings' : 'Настройки', exact: true })
          .click();
        await ui
          .getByRole('radio', { name: current === 'en' ? 'Русский' : 'English', exact: true })
          .click();
        await expect(page.locator('html')).toHaveAttribute('lang', current === 'en' ? 'ru' : 'en');
        await ui
          .getByRole('button', {
            name: current === 'en' ? 'Закрыть настройки' : 'Close settings',
            exact: true,
          })
          .click();
      }
    }
  });
}
