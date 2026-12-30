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

for (const language of ['en', 'ru'])
  test(`ongoing games show localized progress and friendly labels, preserve unknown rounds and scroll in ${language}`, async ({
    page,
    context,
  }, info) => {
    await context.addCookies([{ name: 'lng', value: language, url: process.env.SKADI_URL! }]);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 1280, height: 768 });
    await page.goto(
      new URL('/screen-preview?embedded=1&screen=watch-list', process.env.SKADI_URL).href
    );
    await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
    const ui = canvasUi(page),
      prefix = '00000000-0000-4000-8000-';
    const round = (id: number) =>
      interfaceControls(page).then((controls) =>
        controls.find((c) => c.name === 'watch-round-' + prefix + String(id).padStart(12, '0'))
      );
    await expect
      .poll(async () => (await round(0))?.text)
      .toBe(language === 'ru' ? 'Восток 1 · 0 хонба' : 'East 1 · 0 honba');
    await page.locator('.applicationCanvas').evaluate((element) => {
      const native = element as HTMLCanvasElement & {
        skadiState(): { games: Array<{ round?: number; honba?: number }> };
        skadiApply(state: object): void;
      };
      const state = native.skadiState();
      delete state.games[1].round;
      delete state.games[1].honba;
      native.skadiApply(state);
    });
    expect(await round(1)).toBeUndefined();
    for (const width of [1280, 640]) {
      await page.setViewportSize({ width, height: width === 1280 ? 768 : 420 });
      await page.evaluate(() => window.__skadiUi.frame());
      const controls = await interfaceControls(page),
        progress = (await round(0))!;
      const names = controls.find((c) => c.name === 'watch-players-' + prefix + '000000000000')!;
      const watch = controls.find((c) => c.name === 'watch-' + prefix + '000000000000')!;
      expect(progress.bounds.y).toBeGreaterThanOrEqual(names.bounds.y + names.bounds.height);
      expect(progress.bounds.y + progress.bounds.height).toBeLessThanOrEqual(watch.bounds.y);
      const friendly = prefix + '000000000002';
      for (const id of [prefix + '000000000000', friendly]) {
        expect(controls.find((control) => control.name === 'watch-' + id)).toMatchObject({
          visible: true,
          enabled: true,
        });
      }
      const friendlyProgress = (await round(2))!;
      expect(friendlyProgress.text).toBe(
        language === 'ru'
          ? 'Дружеская игра · Восток 3 · 2 хонба'
          : 'Friendly match · East 3 · 2 honba'
      );
      expect(progress.text).not.toContain(language === 'ru' ? 'Дружеская' : 'Friendly');
      const friendlyAction = controls.find((control) => control.name === 'watch-' + friendly)!;
      expect(friendlyProgress.bounds.y + friendlyProgress.bounds.height).toBeLessThanOrEqual(
        friendlyAction.bounds.y
      );
      await ui
        .getByRole('scrollbar', {
          name: language === 'ru' ? 'Текущие игры' : 'Ongoing games',
          exact: true,
        })
        .press('End');
      await page.evaluate(() => window.__skadiUi.frame());
      expect((await round(5))?.text).toBe(
        language === 'ru' ? 'Юг 2 · 2 хонба' : 'South 2 · 2 honba'
      );
      const last = (await round(5))!;
      expect(last.visible).toBe(true);
      await page.screenshot({ path: info.outputPath(`games-${language}-${width}.png`) });
      await ui
        .getByRole('scrollbar', {
          name: language === 'ru' ? 'Текущие игры' : 'Ongoing games',
          exact: true,
        })
        .press('Home');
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
    expect((await round(2))?.text).toBe(language === 'ru' ? 'Дружеская игра' : 'Friendly match');
  });
