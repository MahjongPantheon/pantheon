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
import type { Page } from '@playwright/test';

test.use({ viewport: { width: 1280, height: 800 }, timezoneId: 'UTC' });
const checkbox = (page: Page) =>
  canvasUi(page).getByRole('checkbox', { name: 'Snow effect', exact: true });
const snow = (page: Page) =>
  page.evaluate(async () => {
    const path = '/app/testing/sceneInspection.ts';
    const scene = (await import(path)).currentScene();
    const data = JSON.parse(scene.client.scene_inspect()).seasonalParticles;
    return {
      ...data,
      season: data.options.snow.available,
      preference: data.options.snow.enabled,
    } as {
      enabled: boolean;
      season: boolean;
      preference: boolean;
      count: number;
      draws: number;
      emissionRate: number;
    };
  });
async function open(page: Page, date = '2026-12-25T12:00:00Z', screen = 'home') {
  await page.clock.setFixedTime(new Date(date));
  await page.goto(
    new URL(`/screen-preview?embedded=1&screen=${screen}`, process.env.SKADI_URL).href
  );
  await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
  await canvasUi(page).getByRole('button', { name: 'Settings', exact: true }).click();
  await expect(canvasUi(page).getByText('Game settings', { exact: true })).toBeVisible();
}

for (const [date, eligible] of [
  ['2026-12-19T23:59:59.999Z', false],
  ['2026-12-20T00:00:00.000Z', true],
  ['2026-12-31T12:00:00.000Z', true],
  ['2027-01-01T12:00:00.000Z', true],
  ['2027-01-10T23:59:59.999Z', true],
  ['2027-01-11T00:00:00.000Z', false],
  ['2027-06-15T12:00:00.000Z', false],
] as const) {
  test(`snow and its setting ${eligible ? 'are available' : 'are disabled'} at ${date}`, async ({
    page,
  }) => {
    await open(page, date);
    await expect.poll(async () => (await snow(page)).season).toBe(eligible);
    if (eligible) {
      await expect(checkbox(page)).toBeVisible();
      await expect(checkbox(page)).toHaveAttribute('aria-checked', 'true');
      await expect.poll(async () => (await snow(page)).draws).toBeGreaterThan(0);
      expect((await snow(page)).emissionRate).toBe(26);
    } else {
      await expect(checkbox(page)).toBeHidden();
      const state = await snow(page);
      expect(state.enabled).toBe(false);
      expect(state.count).toBe(0);
      expect(state.draws).toBe(0);
      // The preference remains on; it cannot bypass the calendar restriction.
      expect(state.preference).toBe(true);
    }
  });
}

test('users can disable snow persistently and re-enable it with the keyboard', async ({
  page,
}, info) => {
  await open(page);
  await expect(checkbox(page)).toHaveAttribute('aria-checked', 'true');
  await checkbox(page).click();
  await expect(checkbox(page)).toHaveAttribute('aria-checked', 'false');
  await expect.poll(async () => (await snow(page)).enabled).toBe(false);
  expect((await snow(page)).count).toBe(0);
  expect((await snow(page)).draws).toBe(0);
  expect(await page.evaluate(() => localStorage.getItem('skadi.snowEnabled'))).toBe('false');
  await page.reload();
  await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
  await canvasUi(page).getByRole('button', { name: 'Settings', exact: true }).click();
  await expect(checkbox(page)).toHaveAttribute('aria-checked', 'false');
  expect((await snow(page)).enabled).toBe(false);
  await checkbox(page).press('Space');
  await expect(checkbox(page)).toHaveAttribute('aria-checked', 'true');
  expect(await page.evaluate(() => localStorage.getItem('skadi.snowEnabled'))).toBe('true');
  await expect.poll(async () => (await snow(page)).draws).toBeGreaterThan(0);
  await page.screenshot({ path: info.outputPath('seasonal-snow-setting.png') });
});

test('an open page follows local midnight and keeps the off preference for future seasons', async ({
  page,
}) => {
  test.setTimeout(60_000);
  await page.clock.install({ time: new Date('2026-12-19T12:00:00Z') });
  await page.goto(new URL('/screen-preview?embedded=1&screen=home', process.env.SKADI_URL).href);
  await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
  await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 1000));
  await canvasUi(page).getByRole('button', { name: 'Settings', exact: true }).click();
  await page.clock.runFor(32);
  await expect(checkbox(page)).toBeHidden();
  await page.clock.setSystemTime(new Date('2026-12-19T23:59:59.900Z'));
  await page.clock.runFor(64);
  expect((await snow(page)).enabled).toBe(false);
  await page.clock.runFor(64);
  await expect(checkbox(page)).toHaveAttribute('aria-checked', 'true');
  expect((await snow(page)).enabled).toBe(true);
  await page.clock.setSystemTime(new Date('2027-01-10T23:59:59.900Z'));
  await page.clock.runFor(64);
  expect((await snow(page)).enabled).toBe(true);
  await page.clock.runFor(64);
  await expect(checkbox(page)).toBeHidden();
  expect((await snow(page)).enabled).toBe(false);
  expect((await snow(page)).count).toBe(0);
  expect((await snow(page)).draws).toBe(0);

  // A backwards clock change refreshes the policy too; a later season retains
  // the saved choice instead of silently turning the effect back on.
  await page.clock.setSystemTime(new Date('2026-12-25T12:00:00Z'));
  await page.clock.runFor(32);
  await checkbox(page).click();
  await page.clock.runFor(32);
  await expect(checkbox(page)).toHaveAttribute('aria-checked', 'false');
  await page.clock.setSystemTime(new Date('2027-06-15T12:00:00Z'));
  await page.clock.runFor(32);
  await expect(checkbox(page)).toBeHidden();
  await page.clock.setSystemTime(new Date('2027-12-20T00:00:00Z'));
  await page.clock.runFor(32);
  await expect(checkbox(page)).toHaveAttribute('aria-checked', 'false');
  expect((await snow(page)).enabled).toBe(false);
});

for (const [zone, date] of [
  ['Pacific/Kiritimati', '2026-12-19T12:00:00Z'],
  ['America/Los_Angeles', '2027-01-11T07:30:00Z'],
] as const) {
  test.describe(`Local seasonal calendar in ${zone}`, () => {
    test.use({ timezoneId: zone });
    test('uses the local date rather than UTC', async ({ page }) => {
      await open(page, date);
      await expect(checkbox(page)).toBeVisible();
      expect((await snow(page)).season).toBe(true);
      expect((await snow(page)).enabled).toBe(true);
    });
  });
}

test('snow and its checkbox stay disabled during gameplay without changing the preference', async ({
  page,
}, info) => {
  await open(page, '2026-12-25T12:00:00Z', 'game-actions');
  await expect(checkbox(page)).toBeHidden();
  await expect(
    canvasUi(page).getByRole('radiogroup', { name: 'Language', exact: true })
  ).toBeVisible();
  const effect = await snow(page);
  expect(effect.enabled).toBe(false);
  expect(effect.count).toBe(0);
  expect(effect.draws).toBe(0);
  expect(effect.preference).toBe(true);
  await page.screenshot({ path: info.outputPath('game-snow-setting.png') });
});

test('the snow setting label follows the selected language', async ({ page, context }) => {
  await context.addCookies([
    { name: 'lng', value: 'ru', domain: process.env.COOKIE_DOMAIN!, path: '/' },
  ]);
  await page.clock.setFixedTime(new Date('2026-12-25T12:00:00Z'));
  await page.goto(new URL('/screen-preview?embedded=1&screen=home', process.env.SKADI_URL).href);
  await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
  await canvasUi(page).getByRole('button', { name: 'Настройки', exact: true }).click();
  await expect(
    canvasUi(page).getByRole('checkbox', { name: 'Эффект снега', exact: true })
  ).toBeVisible();
});
