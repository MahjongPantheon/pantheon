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

import { test, expect } from '@playwright/test';
import { authUi } from './utils/skadi-auth';

/** Runs before the inspection suite in CI and against both kinds of local client. */
test('Skadi boots its expected build and exposes the native login form', async ({
  page,
  request,
}) => {
  test.setTimeout(60_000);
  const response = await request.get(process.env.SKADI_URL!);
  await expect(response).toBeOK();
  const development = (await response.text()).includes('/@vite/client');
  if (process.env.SKADI_EXPECT_MODE)
    expect(development).toBe(process.env.SKADI_EXPECT_MODE === 'development');
  await page.goto(process.env.SKADI_URL!);
  await expect(authUi(page).getByRole('button', { name: 'Log in', exact: true })).toBeVisible({
    timeout: 45_000,
  });
  await expect
    .poll(() =>
      page.evaluate(() => ({
        canvas: typeof (
          document.querySelector('canvas.applicationCanvas') as HTMLCanvasElement & {
            skadiControls?: unknown;
          }
        )?.skadiControls,
        application: typeof window.__skadiUi?.controls,
      }))
    )
    .toEqual(
      development
        ? { canvas: 'function', application: 'function' }
        : { canvas: 'undefined', application: 'undefined' }
    );
});
