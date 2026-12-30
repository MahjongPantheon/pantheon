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
import type { GamingAchievement } from '../../Common/tsclients/proto/mimir.pb';
import { canvasUi, expect } from './utils/skadi-canvas';
import { clickInterface, interfaceControls } from './utils/skadi-interface';

test('progressive achievement tiers keep earned rewards and reveal the next target on completion rather than claiming', async ({
  page,
}, info) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(new URL('/screen-preview?embedded=1&screen=profile', process.env.SKADI_URL).href);
  await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
  await clickInterface(page, 'profile-tab-achievements');
  const stage = async (matches: number, claimed = false) => {
    await page.locator('.applicationCanvas').evaluate(
      async (element, { amount, claim }) => {
        const path = '/@fs/var/www/html/Common/gaming/model.ts';
        const { gamingAchievements, emptyGamingCounters } = await import(path);
        const native = element as HTMLCanvasElement & {
          skadiState(): {
            profile: { matches: number; achievements: object[] };
            achievementRewards: number;
          };
          skadiApply(state: object): void;
        };
        const state = native.skadiState();
        state.profile.matches = amount;
        state.profile.achievements = gamingAchievements({
          ...emptyGamingCounters(),
          matches: amount,
        }).map((item: GamingAchievement) => ({
          ...item,
          unlockedAt: item.progress >= item.target ? '2026-12-01T00:00:00Z' : undefined,
          claimedAt: claim && item.id === 'played-1' ? '2026-12-02T00:00:00Z' : undefined,
        }));
        state.achievementRewards =
          amount >= 1000 ? 3 : amount >= 10 ? 1 : amount >= 1 && !claim ? 1 : 0;
        native.skadiApply(state);
      },
      { amount: matches, claim: claimed }
    );
    await page.evaluate(() => window.__skadiUi.frame());
  };
  const tiers = async () =>
    (await interfaceControls(page))
      .filter((c) => /^profile-played-\d+-name$/.test(c.name))
      .map((c) => Number(c.name.match(/played-(\d+)/)![1]));
  await stage(0);
  expect(await tiers()).toEqual([1]);
  expect((await interfaceControls(page)).some((c) => c.name === 'profile-won-10-name')).toBe(false);
  await stage(1);
  expect(await tiers()).toEqual([1, 10]);
  const ui = canvasUi(page);
  await expect(ui.getByRole('button', { name: 'Claim 2,000 coins', exact: true })).toBeEnabled();
  await stage(1, true);
  expect(await tiers()).toEqual([1, 10]);
  await expect(ui.getByRole('button', { name: 'Reward claimed', exact: true })).toBeDisabled();
  await stage(10, true);
  expect(await tiers()).toEqual([1, 10, 100]);
  await page.screenshot({ path: info.outputPath('progressive-achievement-tiers.png') });
  await stage(1000, true);
  expect(await tiers()).toEqual([1, 10, 100, 1000]);
});
