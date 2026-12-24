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
import { withScreenshotsOnTestFail } from './utils/screenshots';

withScreenshotsOnTestFail();

test('SMOKE-002: Visitor can open Tyr', async ({ page }) => {
  await page.goto(process.env.TYR_URL!);
  await expect(page).toHaveTitle(/Tyr/);
});

test('SMOKE-001: Visitor can open Sigrun', async ({ page }) => {
  await page.goto(process.env.SIGRUN_URL!);
  await expect(page).toHaveTitle(/Sigrun/);
});

test('SMOKE-003: Visitor can open Forseti', async ({ page }) => {
  await page.goto(process.env.FORSETI_URL!);
  await expect(page).toHaveTitle(/Forseti/);
});
