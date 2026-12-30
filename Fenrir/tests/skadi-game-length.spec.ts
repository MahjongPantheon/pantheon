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
import type { LobbyRules } from '../../Common/lobbyRules';
import { expect } from '@playwright/test';
import { clickInterface, interfaceControls } from './utils/skadi-interface';

for (const language of ['en', 'ru'])
  test(`game length and extra wind explanations follow effective rules and fit in ${language}`, async ({
    page,
    context,
  }, info) => {
    await context.addCookies([{ name: 'lng', value: language, url: process.env.SKADI_URL! }]);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 1280, height: 768 });
    await page.goto(new URL('/screen-preview?embedded=1&screen=lobby', process.env.SKADI_URL).href);
    await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
    let opened = false;
    for (const tonpuusen of [false, true])
      for (const extra of [true, false]) {
        await page.locator('.applicationCanvas').evaluate(
          async (element, { tonpuusen: shortGame, extra: additional }) => {
            const path = '/app/i18n/lobbyRules.ts',
              { lobbyRuleRows } = await import(path);
            const rules: LobbyRules = {
              title: 'Length fixture',
              startPoints: 25000,
              goalPoints: 40000,
              uma: [15000, 5000, -5000, -15000],
              oka: 0,
              equalizeUma: false,
              excludedYaku: [],
              playAdditionalRounds: additional,
              riichiGoesToWinner: true,
              atamahane: false,
              tobi: true,
              kazoeYakuman: true,
              kiriageMangan: false,
              kuitan: true,
              akadora: true,
              agariyame: true,
              stackingYakumans: true,
              nagashiMangan: true,
              yakuWithPao: [],
              tonpuusen: shortGame,
            };
            const native = element as HTMLCanvasElement & {
              skadiState(): { lobbyRules: object };
              skadiApply(state: object): void;
            };
            const state = native.skadiState();
            state.lobbyRules = lobbyRuleRows(rules);
            native.skadiApply(state);
          },
          { tonpuusen, extra }
        );
        if (!opened) {
          await clickInterface(page, 'lobby-rules');
          opened = true;
        }
        for (const width of [1280, 640]) {
          await page.setViewportSize({ width, height: width === 1280 ? 768 : 420 });
          await page.evaluate(() => window.__skadiUi.frame());
          const controls = await interfaceControls(page);
          const dialog = controls.find((c) => c.name === 'lobby-rules-dialog')!.bounds;
          const value = controls.find((c) => c.name === 'lobby-rule-value-0')!;
          const note = controls.find((c) => c.name === 'lobby-rules-length-description')!;
          const last = controls.find((c) => c.name === 'lobby-rule-value-22')!.bounds;
          expect(value.text).toBe(
            language === 'ru'
              ? tonpuusen
                ? 'Тонпусен (только Восток)'
                : 'Ханчан (Восток–Юг)'
              : tonpuusen
                ? 'Tonpuusen (East only)'
                : 'Hanchan (East–South)'
          );
          if (extra) {
            expect(note.text).toContain(language === 'ru' ? '40 000' : '40,000');
            expect(note.text).toContain(
              language === 'ru' ? (tonpuusen ? 'Юг' : 'Запад') : tonpuusen ? 'South' : 'West'
            );
            expect(note.text).toContain(
              language === 'ru' ? 'не более одного круга' : 'at most one extra wind'
            );
          } else
            expect(note.text).toContain(
              language === 'ru' ? 'Дополнительного круга нет' : 'No extra wind is played'
            );
          expect(note.text).not.toContain('%1');
          expect(note.text).not.toContain('%2');
          expect(dialog.y).toBeGreaterThanOrEqual(0);
          expect(dialog.y + dialog.height).toBeLessThanOrEqual(width === 1280 ? 768 : 420);
          expect(note.bounds.y).toBeGreaterThanOrEqual(last.y + last.height);
          expect(note.bounds.y + note.bounds.height).toBeLessThan(dialog.y + dialog.height);
          const measured = await page.evaluate(
            ({ text, size, family }) => {
              const c = document.createElement('canvas').getContext('2d')!;
              c.font = `${size}px '${family}'`;
              return c.measureText(text).width;
            },
            { text: value.text!, size: (value.fontSize! * width) / 1280, family: value.fontFamily! }
          );
          expect(measured).toBeLessThanOrEqual(value.bounds.width + 2);
          await page.screenshot({
            path: info.outputPath(`length-${tonpuusen}-${extra}-${width}.png`),
          });
        }
      }
  });
