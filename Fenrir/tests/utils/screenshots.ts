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

import { test } from '@playwright/test';

export const withScreenshotsOnTestFail = () => {
  test.afterEach(async ({ page }, testInfo) => {
    if (testInfo.status !== testInfo.expectedStatus) {
      const screenshotPath = testInfo.outputPath('failure.png');
      await page.screenshot({ path: screenshotPath, fullPage: true });
      await testInfo.attach('Failure screenshot', {
        path: screenshotPath,
        contentType: 'image/png',
      });
      try {
        const canvas = page.locator('.applicationCanvas').first();
        if (await canvas.count()) {
          const native = await canvas.evaluate((element) => {
            const inspect = (
              element as HTMLCanvasElement & {
                skadiControls?: () => Array<Record<string, unknown>>;
              }
            ).skadiControls;
            if (!inspect) return undefined;
            return {
              state: window.__skadiUi?.state(),
              controls: inspect().map(({ name, role, visible, enabled, bounds }) => ({
                name,
                role,
                visible,
                enabled,
                bounds,
              })),
            };
          });
          if (native)
            await testInfo.attach('Native interface state', {
              body: JSON.stringify(native),
              contentType: 'application/json',
            });
        }
      } catch {
        // A failed navigation may have removed the development canvas.
      }
    }
  });
};
