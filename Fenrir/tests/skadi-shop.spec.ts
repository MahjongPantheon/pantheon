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

import { readFileSync } from 'node:fs';
import { test } from './utils/addon-test';
import { withScreenshotsOnTestFail } from './utils/screenshots';
import { authUi, chooseLogin } from './utils/skadi-auth';
import { canvasUi, expect } from './utils/skadi-canvas';
import { interfaceControls, interfaceScreen } from './utils/skadi-interface';
import { advanceSkadiTime, pauseSkadiTime } from './utils/skadi-clock';

withScreenshotsOnTestFail();
test.use({ actionTimeout: 15000 });

test('Skadi shop: buy, equip, preview, persist and rotate purchased backgrounds', async ({
  page,
  request,
}) => {
  test.setTimeout(180000);
  test.skip(
    !process.env.SHOP_FIXTURE,
    'Run bash Skadi/tests/shop.sh for a disposable funded account'
  );
  const person = JSON.parse(readFileSync(process.env.SHOP_FIXTURE!, 'utf8')) as {
    email: string;
    password: string;
    personId: number;
    authToken: string;
  };
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.clock.install();
  await page.setViewportSize({ width: 1280, height: 768 });
  await page.goto(process.env.SKADI_URL!);
  await interfaceScreen(page, 'login');
  const ui = canvasUi(page);
  await chooseLogin(page);
  await authUi(page).getByLabel('Email', { exact: true }).fill(person.email);
  await authUi(page).getByLabel('Password', { exact: true }).fill(person.password);
  await authUi(page).getByRole('button', { name: 'Log in', exact: true }).click();
  await interfaceScreen(page, 'home');
  const homeBadges = await interfaceControls(page);
  await ui.getByRole('button', { name: /^Wishing crystals:/ }).click();
  await interfaceScreen(page, 'shop');
  const shopBadges = await interfaceControls(page);
  for (const [main, shop] of [
    ['ticket-SILVER', 'ticket-SILVER'],
    ['ticket-GOLD', 'ticket-GOLD'],
    ['coin-count', 'coin-count'],
  ]) {
    const original = homeBadges.find((control) => control.name === main)!;
    const badge = shopBadges.find((control) => control.name === shop)!;
    expect(badge.bounds.height).toBe(original.bounds.height);
    const originalLabel = homeBadges.find((control) => control.name === main + '-label')!;
    const badgeLabel = shopBadges.find((control) => control.name === shop + '-label')!;
    expect(badgeLabel.fontSize).toBe(originalLabel.fontSize);
    expect(badgeLabel.color).toBe(originalLabel.color);
  }
  const chosen = (id: string) => ui.getByRole('button', { name: 'Use ' + id, exact: true });
  const buy = (name: string) =>
    ui.getByRole('button', { name: `Buy ${name} for 5 wishing crystals`, exact: true });
  const headers = {
    'X-Current-Person-Id': String(person.personId),
    'X-Auth-Token': person.authToken,
  };
  const persisted = async () => {
    const response = await request.post(process.env.FREY_URL! + '/v2/common.Frey/GetOnlineShop', {
      headers,
      data: {},
    });
    await expect(response).toBeOK();
    return response.json();
  };
  expect(
    (await persisted()).items.filter((item: { kind: string }) => item.kind === 'background')
  ).toHaveLength(8);
  const lockedPurchase = await request.post(
    process.env.FREY_URL! + '/v2/common.Frey/BuyOnlineShopItem',
    { headers, data: { itemId: 'background:above-the-cloudline' } }
  );
  expect(lockedPurchase.status()).toBe(403);
  expect(await lockedPurchase.json()).toMatchObject({ code: 'permission_denied' });
  await buy('Jade fish').click();
  await chosen('Jade fish').click();
  await expect(chosen('Jade fish')).toHaveAttribute('aria-pressed', 'true');
  await ui.getByRole('tab', { name: 'Tile backs', exact: true }).click();
  await expect(chosen('Golden cedar')).toHaveAttribute('aria-pressed', 'true');
  await expect(chosen('Obsidian mosaic')).toBeHidden();
  await buy('Obsidian mosaic').click();
  await chosen('Obsidian mosaic').click();
  await expect(chosen('Obsidian mosaic')).toHaveAttribute('aria-pressed', 'true');
  await expect
    .poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('skadi.cosmetics')!).tileBack))
    .toBe('obsidian');
  await page.screenshot({ path: test.info().outputPath('shop-backs.png') });
  await ui.getByRole('tab', { name: 'Table surfaces', exact: true }).click();
  await buy('Linen').click();
  await chosen('Linen').click();
  await ui.getByRole('tab', { name: 'Backgrounds', exact: true }).click();
  await expect(buy('Above the cloudline')).toBeHidden();
  await expect(ui.getByRole('button', { name: 'View Before the break', exact: true })).toBeHidden();
  await buy('Breakfast at the glaziers').click();
  await chosen('Breakfast at the glaziers').click();
  await page.screenshot({ path: test.info().outputPath('shop-backgrounds.png') });
  await ui.getByRole('button', { name: 'View Knees above the sill', exact: true }).click();
  await expect
    .poll(
      async () =>
        (await interfaceControls(page)).find(
          (control) => control.name === 'shop-background-preview'
        )?.source
    )
    .toContain('/backgrounds/knees-above-the-sill.avif');
  const thumb = (await interfaceControls(page)).find(
    (control) => control.name === 'shop-image-background:knees-above-the-sill'
  );
  expect(thumb?.source).toContain('/backgrounds/previews/');
  expect(thumb!.bounds.width).toBeGreaterThan(100);
  expect(thumb!.bounds.height).toBeGreaterThan(80);
  await buy('Knees above the sill').click();
  await chosen('Knees above the sill').click();
  await expect(chosen('Breakfast at the glaziers')).toHaveAttribute('aria-pressed', 'true');
  await expect(chosen('Knees above the sill')).toHaveAttribute('aria-pressed', 'true');
  // All twenty-five starting gems have now been spent on five different items.
  await expect(buy('No seat like the front')).toBeDisabled();
  await ui.getByRole('tab', { name: 'Magic tools', exact: true }).click();
  const tool = (name: string) => ui.getByRole('button', { name, exact: true });
  await tool('Buy silver ticket · 12,000 coins').click();
  await expect(ui.getByRole('button', { name: 'Silver tickets: 1', exact: true })).toBeVisible();
  await tool('Buy gold ticket · 18,000 coins').click();
  await expect(ui.getByRole('button', { name: 'Gold tickets: 1', exact: true })).toBeVisible();
  await tool('Buy a wishing crystal · 3,000 coins').click();
  await expect(ui.getByRole('button', { name: 'Wishing crystals: 1', exact: true })).toBeVisible();
  // Lose the next successful response, then recover the same purchase after reload at zero coins.
  await page.route('**/common.Frey/BuyOnlineMagicTool', async (route) => {
    await route.fetch();
    await route.abort();
  });
  await tool('Buy a wishing crystal · 3,000 coins').click();
  await expect(tool('Retry purchase')).toBeVisible({ timeout: 20_000 });
  await page.unroute('**/common.Frey/BuyOnlineMagicTool');
  await page.reload();
  await interfaceScreen(page, 'home');
  await ui.getByRole('button', { name: /^Wishing crystals:/ }).click();
  await interfaceScreen(page, 'shop');
  await ui.getByRole('tab', { name: 'Magic tools', exact: true }).click();
  await expect(ui.getByRole('button', { name: 'Coins: 0', exact: true })).toBeVisible();
  await expect(ui.getByRole('button', { name: 'Refill 1,000 coins', exact: true })).toBeVisible();
  await tool('Retry purchase').click();
  await expect(tool('Retry purchase')).toBeHidden();
  await expect(ui.getByRole('button', { name: 'Wishing crystals: 2', exact: true })).toBeVisible();
  await expect(tool('Buy a wishing crystal · 3,000 coins')).toBeDisabled();
  await page.screenshot({ path: test.info().outputPath('shop-magic-tools.png') });
  await expect
    .poll(async () => (await persisted()).selectedItemIds.sort())
    .toEqual([
      'back:obsidian',
      'background:breakfast-at-the-glaziers',
      'background:knees-above-the-sill',
      'stick:fish',
      'surface:2',
    ]);
  // Hold a real startup resource to observe the actual loading layer past ten seconds.
  let release!: () => void;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/assets/mahjong-cafe-anime.avif', async (route) => {
    await held;
    await route.continue();
  });
  const loadingSource = async () => {
    // Vite can refresh dependency URLs while the scene harness warms new modules.
    const inspection = await page.request.get(
      new URL('/app/testing/clickRippleInspection.ts', process.env.SKADI_URL).href
    );
    const engineStore = (await inspection.text()).match(/from ["']([^"']+)["']/)![1];
    return page.evaluate(async (path) => {
      const { EngineStore } = await import(path);
      const texture = EngineStore.LastCreatedScene?.textures.find(
        (entry: { name: string }) => entry.name === 'skadi_loading'
      );
      return texture?.getControlByName('loading-background').source as string | undefined;
    }, engineStore);
  };
  try {
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => !!window.__skadiUi);
    await expect
      .poll(loadingSource)
      .toMatch(/backgrounds\/(breakfast-at-the-glaziers|knees-above-the-sill)\.avif/);
    const first = await loadingSource();
    // The successor is ready before the first ten-second display finishes.
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            window.__skadiUi
              .graphics()
              .filter(
                (entry) =>
                  entry.loaded &&
                  /backgrounds\/(breakfast-at-the-glaziers|knees-above-the-sill)\.avif/.test(
                    entry.source
                  )
              ).length
        )
      )
      .toBe(2);
    await pauseSkadiTime(page);
    await advanceSkadiTime(page, 1000);
    expect(await loadingSource()).toBe(first);
    await advanceSkadiTime(page, 10_000);
    await expect.poll(loadingSource).not.toBe(first);
  } finally {
    await page.clock.resume();
    release();
  }
  await page.unrouteAll({ behavior: 'wait' });
  await interfaceScreen(page, 'home');
  await ui.getByRole('button', { name: /^Wishing crystals:/ }).click();
  await interfaceScreen(page, 'shop');
  await expect(chosen('Jade fish')).toHaveAttribute('aria-pressed', 'true');
  await ui.getByRole('tab', { name: 'Backgrounds', exact: true }).click();
  await chosen('Breakfast at the glaziers').click();
  await chosen('Knees above the sill').click();
  await expect
    .poll(async () => (await persisted()).selectedItemIds)
    .toEqual(['stick:fish', 'back:obsidian', 'surface:2']);
  await expect
    .poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('skadi.shopSelection')!).ids))
    .toEqual(['stick:fish', 'back:obsidian', 'surface:2']);
  expect(
    await page.evaluate(() => JSON.parse(localStorage.getItem('skadi.cosmetics')!).riichiStick)
  ).toBe('fish');
  expect(
    await page.evaluate(() => JSON.parse(localStorage.getItem('skadi.cosmetics')!).tileBack)
  ).toBe('obsidian');
  expect(await page.evaluate(() => localStorage.getItem('skadi.tableSurface'))).toBe('2');
  // Keep the fallback image free to prepare. Holding that same image would
  // prevent the GPU loader from ever displaying it. The preview supplies a
  // deterministic slow-load progress value while retaining the real selection.
  await page.goto(
    new URL(
      '/screen-preview?embedded=1&screen=canvas-loading&loading-progress=20',
      process.env.SKADI_URL
    ).href
  );
  await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
  await expect.poll(loadingSource).toContain('mahjong-cafe-anime.avif');
  await page.goto(process.env.SKADI_URL!);
  await interfaceScreen(page, 'home');
  await ui.getByRole('button', { name: 'Settings', exact: true }).click();
  await expect(ui.getByText('Table surface', { exact: true })).toBeHidden();
  await expect(ui.getByRole('button', { name: 'Customization', exact: true })).toBeHidden();
  await expect(ui.getByRole('button', { name: 'Tile backs', exact: true })).toBeHidden();
  await expect(ui.getByRole('button', { name: 'Riichi sticks', exact: true })).toBeHidden();
  expect(errors).toEqual([]);
});
