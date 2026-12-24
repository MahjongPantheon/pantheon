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
import { expect } from '@playwright/test';
import { interfaceControls } from './utils/skadi-interface';

for (const width of [1280, 640]) {
  test(`profile chart labels align with their right edges at ${width}px`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width, height: width === 1280 ? 800 : 420 });
    await page.goto(
      new URL('/screen-preview?embedded=1&screen=profile', process.env.SKADI_URL).href
    );
    await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
    const controls = await interfaceControls(page);
    const get = (name: string) => controls.find((control) => control.name === name)!;
    const gauge = get('profile-rating-gauge').bounds;
    const maximum = get('profile-rank-max');
    expect(maximum.textAlign).toBe('right');
    expect(maximum.bounds.x + maximum.bounds.width).toBeCloseTo(gauge.x + gauge.width, 0);
    const graph = get('profile-placement-graph').bounds;
    const last = get('profile-history-last');
    expect(last.textAlign).toBe('right');
    expect(last.bounds.x + last.bounds.width).toBeCloseTo(graph.x + graph.width, 0);
    const first = get('profile-history-first');
    expect(first.bounds.x).toBeCloseTo(graph.x, 0);
    const title = get('profile-history-title').bounds;
    expect(title.y - maximum.bounds.y - maximum.bounds.height).toBeGreaterThanOrEqual(
      (16 * width) / 1280 - 1
    );
    await page.screenshot({ path: test.info().outputPath('profile-chart-labels.png') });
  });
}
