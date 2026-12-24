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

import { randomUUID } from 'node:crypto';
import { mkdir } from 'node:fs/promises';

import { test } from '@playwright/test';

export const withScreenshotsOnTestFail = () => {
  test.afterEach(async ({ page }, testInfo) => {
    if (testInfo.status !== testInfo.expectedStatus) {
      await mkdir(`playwright-report/screenshots`, { recursive: true });
      const filename = `screenshot-${testInfo.title}-${randomUUID()}.png`;
      const screenshotPath = `playwright-report/screenshots/${filename}`;
      await page.screenshot({ path: screenshotPath, fullPage: true });
      await testInfo.attach(filename, { path: screenshotPath });
    }
  });
};
