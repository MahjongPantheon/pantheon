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

for (const [screen, tabs] of [
  ['profile', ['Achievements', 'Game history', 'Games']],
  ['shop-backgrounds', ['Tile backs', 'Backgrounds']],
] as const) {
  test(`${screen} tabs and button selections update without a crossfade`, async ({ page }) => {
    await page.clock.install();
    await page.goto(
      new URL(`/screen-preview?embedded=1&screen=${screen}`, process.env.SKADI_URL).href
    );
    await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
    const fade = () =>
      page.evaluate(
        () =>
          (
            window.__skadiUi.controls().find((control) => control.name === 'interface-transition')
              ?.metadata as { progress: number }
          )?.progress
      );
    await expect.poll(fade).toBe(1);
    await page.clock.pauseAt(new Date(Date.now() + 1000));
    const ui = canvasUi(page);
    for (const name of tabs) {
      const tab = ui.getByRole('tab', { name, exact: true });
      await tab.click();
      await page.clock.runFor(32);
      await expect(tab).toHaveAttribute('aria-selected', 'true');
      expect(await fade()).toBe(1);
    }
    if (screen === 'shop-backgrounds') {
      const choices = (await ui.getByRole('button').all()).filter(
        (control) =>
          control.name.startsWith('shop-view-background:') && control.inViewport && control.enabled
      );
      expect(choices.length).toBeGreaterThan(1);
      const choice = ui.getByRole('button', { name: choices[1].label, exact: true });
      await choice.click();
      await page.clock.runFor(32);
      await expect(choice).toHaveAttribute('aria-pressed', 'true');
      expect(await fade()).toBe(1);
    }
  });
}

test('screen and overlay crossfades last 200 ms and playback reuses prepared pixels', async ({
  page,
}, info) => {
  await page.addInitScript(() => localStorage.setItem('skadi.snowEnabled', 'false'));
  await page.clock.install();
  await page.setViewportSize({ width: 1280, height: 768 });
  await page.goto(new URL('/screen-preview?embedded=1&screen=home', process.env.SKADI_URL).href);
  await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
  const fade = () =>
    page.evaluate(
      () =>
        window.__skadiUi.controls().find((control) => control.name === 'interface-transition')
          ?.metadata as { progress: number; uploads: number; duration: number }
    );
  await expect.poll(async () => (await fade())?.progress).toBe(1);
  const ui = canvasUi(page);
  // Prepare settings artwork before measuring playback-only texture uploads.
  await ui.getByRole('button', { name: 'Settings', exact: true }).click();
  await expect.poll(async () => (await fade()).progress).toBe(1);
  await ui.getByRole('button', { name: 'Close settings', exact: true }).click();
  await expect.poll(async () => (await fade()).progress).toBe(1);
  await page.clock.pauseAt(new Date(Date.now() + 1000));
  await ui.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.clock.runFor(32);
  expect((await fade()).duration).toBe(200);
  expect((await fade()).progress).toBeLessThan(0.1);
  const uploads = (await fade()).uploads;
  await page.clock.runFor(96);
  expect((await fade()).progress).toBeGreaterThan(0.3);
  expect((await fade()).progress).toBeLessThan(0.8);
  expect((await fade()).uploads).toBe(uploads);
  await page.screenshot({ path: info.outputPath('settings-halfway.png') });
  await ui.getByRole('button', { name: 'Close settings', exact: true }).click();
  await page.clock.runFor(16);
  expect((await fade()).progress).toBeLessThan(0.1);
  await page.clock.runFor(216);
  expect((await fade()).progress).toBe(1);
  await expect(ui.getByRole('button', { name: 'Close settings', exact: true })).toHaveCount(0);
  await ui.getByRole('button', { name: 'Silver tickets: 3', exact: true }).click();
  await page.clock.runFor(32);
  expect((await fade()).duration).toBe(200);
  expect((await fade()).progress).toBeLessThan(0.1);
  await page.clock.runFor(96);
  expect((await fade()).progress).toBeGreaterThan(0.3);
  expect((await fade()).progress).toBeLessThan(0.8);
  await page.clock.runFor(96);
  expect((await fade()).progress).toBe(1);
  // The header's existing entrance finishes independently of the screen fade.
  await page.clock.runFor(256);
  await ui.getByRole('button', { name: 'Back', exact: true }).click();
  await page.clock.runFor(32);
  expect((await fade()).duration).toBe(200);
  expect((await fade()).progress).toBeLessThan(0.1);
  await page.setViewportSize({ width: 960, height: 720 });
  await expect(page.locator('.applicationCanvas')).toHaveJSProperty('width', 960);
  await page.clock.runFor(32);
  expect((await fade()).progress).toBe(1);
});

test('reduced motion presents the final screen and overlay immediately', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(new URL('/screen-preview?embedded=1&screen=home', process.env.SKADI_URL).href);
  await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
  const ui = canvasUi(page);
  await ui.getByRole('button', { name: 'Settings', exact: true }).click();
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          (
            window.__skadiUi.controls().find((control) => control.name === 'interface-transition')
              ?.metadata as { progress: number }
          )?.progress
      )
    )
    .toBe(1);
  await expect(ui.getByRole('button', { name: 'Close settings', exact: true })).toBeVisible();
});
