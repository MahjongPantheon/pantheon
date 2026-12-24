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

(async () => {
  const { chromium } = await import('@playwright/test');
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  page.on('pageerror', (error) => console.log(error.stack));
  await page.goto('http://skadi.pantheon.local/screen-preview');
  for (const screen of ['game-table', 'game-late', 'game-settings']) {
    await page.getByLabel('Screen', { exact: true }).selectOption(screen);
    await page.waitForFunction(() =>
      document.querySelector('output')?.textContent?.includes('Ready')
    );
    console.log('READY ' + screen);
  }
  await browser.close();
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
