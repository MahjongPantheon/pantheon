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

import { type Page } from '@playwright/test';
import { canvasUi, expect } from './skadi-canvas';

export type HudControl = {
  id: string;
  label: string;
  enabled: boolean;
  border: number;
  x: number;
  y: number;
  width: number;
  height: number;
};

const developmentPages = new WeakMap<Page, boolean>();

/** Use the same Vite module identity as the page, including its refresh timestamp. */
export async function skadiStoreModule(page: Page) {
  const source = await (
    await page.request.get(new URL('/app/index.ts', page.url()).toString())
  ).text();
  const path = source.match(/import\(["']([^"']*\/gui\/services\.ts[^"']*)["']\)/)?.[1];
  if (!path) throw new Error('Skadi development store module is unavailable');
  return path;
}

/** Inspect the running scene's modules instead of creating empty copies after Vite refreshes. */
export async function skadiSceneModules(page: Page) {
  const source = await (
    await page.request.get(new URL('/app/gui/scene/index.ts', page.url()).toString())
  ).text();
  const resources = source.match(/["']([^"']*\/resources\.ts[^"']*)["']/)?.[1];
  const queue = source.match(/["']([^"']*\/animationQueue\.ts[^"']*)["']/)?.[1];
  if (!resources || !queue) throw new Error('Skadi development scene modules are unavailable');
  return { resources, queue };
}

/** Resolve the inspector attached by the running page, including its Vite timestamp. */
export async function skadiSceneInspectionModule(page: Page) {
  const source = await (await page.request.get(new URL('/web/main.ts', page.url()).href)).text();
  const path = source.match(/import\(["']([^"']*\/testing\/sceneInspection\.ts[^"']*)["']\)/)?.[1];
  if (!path) throw new Error('Skadi development scene inspection module is unavailable');
  return path;
}

/** Read the rendered GUI geometry; activation still uses a real browser pointer. */
export async function hudControls(page: Page): Promise<HudControl[]> {
  return page.evaluate(
    async (paths) => {
      // The fixture owns its scene; a timestamped Vite import can create a second resource module.
      const fixture = window.__skadiSceneTest;
      if (fixture) return fixture.hud();
      if (window.__skadiMultiplayer) return window.__skadiMultiplayer.hud();
      const { res } = await import(paths.resources);
      if (!res.mat.table) return [];
      const { inspectHud } = await import(paths.inspection);
      return inspectHud(res.mat.table.getScene());
    },
    { resources: '/app/gui/scene/resources.ts', inspection: '/app/testing/sceneInspection.ts' }
  );
}

export async function clickHud(page: Page, label: string | RegExp, index = 0) {
  // Production has no development inspection modules; exercise its keyboard equivalent.
  let development = developmentPages.get(page);
  if (development === undefined) {
    development = (await page.locator('script[src*="/@vite/client"]').count()) > 0;
    developmentPages.set(page, development);
  }
  if (!development) {
    await canvasUi(page)
      .getByRole('button', { name: label, exact: typeof label === 'string' })
      .nth(index)
      .press('Enter');
    return;
  }
  const matching = async () =>
    (await hudControls(page)).filter((control) =>
      typeof label === 'string' ? control.label === label : label.test(control.label)
    );
  let picked!: HudControl;
  await expect
    .poll(
      async () => {
        const control = (await matching())[index];
        const ready =
          !!control?.enabled &&
          control.x > 0 &&
          control.y > 0 &&
          control.width > 0 &&
          control.height > 0;
        if (ready) picked = control;
        return ready;
      },
      { timeout: 15000 }
    )
    .toBe(true);
  const control = picked;
  const viewport = page.viewportSize()!;
  expect(control.x).toBeGreaterThan(0);
  expect(control.x).toBeLessThan(viewport.width);
  expect(control.y).toBeGreaterThan(0);
  expect(control.y).toBeLessThan(viewport.height);
  await page.mouse.click(control.x, control.y);
}

/** Project a real tile from the development scene harness, then pick it normally. */
export async function clickSceneTile(page: Page, tileId: number) {
  const point = await page.evaluate(
    (id) => window.__skadiSceneTest.pointForTile({ tileId: id, seat: 0, zone: 'hand' }),
    tileId
  );
  await page.mouse.click(point.x, point.y);
}
