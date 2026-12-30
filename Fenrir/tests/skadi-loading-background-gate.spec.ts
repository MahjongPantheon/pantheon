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
import { pauseSkadiTime } from './utils/skadi-clock';

for (const completed of [20, 70, 90]) {
  test(`SKADI-103: background eligibility is decided after one second at ${completed}%`, async ({
    page,
    request,
  }) => {
    test.setTimeout(60000);
    const inspection = await request.get(
      new URL('/app/testing/clickRippleInspection.ts', process.env.SKADI_URL).href
    );
    const engineModule = (await inspection.text()).match(/from ["']([^"']+)["']/)![1];
    const bridge = await request.get(new URL('/web/bridge.ts', process.env.SKADI_URL).href);
    const shopModule = (await bridge.text()).match(
      /from ["']([^"']*\/gui\/settings\/shopSelection\.ts[^"']*)["']/
    )![1];
    await page.addInitScript(() =>
      localStorage.setItem('skadi.shopSelection', JSON.stringify({ personId: 1, ids: [] }))
    );
    const downloads: string[] = [];
    page.on('request', (entry) => {
      if (
        ['image', 'fetch'].includes(entry.resourceType()) &&
        new URL(entry.url()).pathname.includes('/backgrounds/')
      )
        downloads.push(entry.url());
    });
    await page.clock.install();
    await page.goto(
      new URL(
        '/screen-preview?embedded=1&screen=canvas-loading&loading-progress=100',
        process.env.SKADI_URL
      ).href
    );
    await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true', {
      timeout: 30_000,
    });
    await pauseSkadiTime(page);
    await page.evaluate(
      async ({ path, shop, value }) => {
        const { EngineStore } = await import(path);
        const loading = EngineStore.LastCreatedEngine.loadingScreen;
        loading.hideLoadingUI();
        // Slow startup may legitimately show art; select this uncached image only
        // for the controlled load, while keeping all request observations intact.
        const { applyShopSelection } = await import(shop);
        applyShopSelection(['background:above-the-cloudline'], 1);
        loading.setProgress({ completed: value, total: 100 });
        loading.displayLoadingUI();
      },
      { path: engineModule, shop: shopModule, value: completed }
    );
    const backgroundVisible = async () =>
      (await canvasUi(page).all()).some(
        (control) => control.name === 'loading-background' && control.visible
      );
    const backgroundLayers = () =>
      page.evaluate(async (path) => {
        const { EngineStore } = await import(path);
        return EngineStore.LastCreatedScene.layers.filter((layer: { name: string }) =>
          layer.name.startsWith('loading-background')
        ).length;
      }, engineModule);
    await page.clock.runFor(900);
    expect(await backgroundVisible()).toBe(false);
    expect(await backgroundLayers()).toBe(0);
    expect(downloads).toEqual([]);
    await page.clock.runFor(150);
    if (completed < 70) {
      await expect
        .poll(async () => {
          await page.clock.runFor(20);
          return downloads.length;
        })
        .toBeGreaterThan(0);
      await expect
        .poll(async () => {
          await page.clock.runFor(20);
          return backgroundVisible();
        })
        .toBe(true);
      await page.evaluate(async (path) => {
        const { EngineStore } = await import(path);
        EngineStore.LastCreatedEngine.loadingScreen.setProgress({ completed: 95, total: 100 });
      }, engineModule);
      await page.clock.runFor(200);
      expect(await backgroundVisible()).toBe(true);
    } else {
      await page.clock.runFor(1500);
      expect(await backgroundVisible()).toBe(false);
      expect(await backgroundLayers()).toBe(0);
      expect(downloads).toEqual([]);
    }
  });
}

test('SKADI-103: a load hidden before one second never requests background artwork', async ({
  page,
  request,
}) => {
  const inspection = await request.get(
    new URL('/app/testing/clickRippleInspection.ts', process.env.SKADI_URL).href
  );
  const engineModule = (await inspection.text()).match(/from ["']([^"']+)["']/)![1];
  const bridge = await request.get(new URL('/web/bridge.ts', process.env.SKADI_URL).href);
  const shopModule = (await bridge.text()).match(
    /from ["']([^"']*\/gui\/settings\/shopSelection\.ts[^"']*)["']/
  )![1];
  await page.addInitScript(() =>
    localStorage.setItem('skadi.shopSelection', JSON.stringify({ personId: 1, ids: [] }))
  );
  const downloads: string[] = [];
  page.on('request', (entry) => {
    if (entry.resourceType() === 'image' && new URL(entry.url()).pathname.includes('/backgrounds/'))
      downloads.push(entry.url());
  });
  await page.clock.install();
  await page.goto(
    new URL(
      '/screen-preview?embedded=1&screen=canvas-loading&loading-progress=100',
      process.env.SKADI_URL
    ).href
  );
  await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true', {
    timeout: 30_000,
  });
  await pauseSkadiTime(page);
  await page.evaluate(
    async ({ path, shop }) => {
      const { EngineStore } = await import(path);
      const loading = EngineStore.LastCreatedEngine.loadingScreen;
      loading.hideLoadingUI();
      const { applyShopSelection } = await import(shop);
      applyShopSelection(['background:above-the-cloudline'], 1);
      loading.setProgress({ completed: 20, total: 100 });
      loading.displayLoadingUI();
    },
    { path: engineModule, shop: shopModule }
  );
  await page.clock.runFor(600);
  await page.evaluate(async (path) => {
    const { EngineStore } = await import(path);
    EngineStore.LastCreatedEngine.loadingScreen.hideLoadingUI();
  }, engineModule);
  await page.clock.runFor(1500);
  expect(downloads).toEqual([]);
  expect(
    (await canvasUi(page).all()).some(
      (control) => control.name === 'loading-background' && control.visible
    )
  ).toBe(false);
});
