/* This file is part of Pantheon. SPDX-License-Identifier: GPL-3.0-or-later */

import { test } from './utils/addon-test';
import { canvasUi, expect } from './utils/skadi-canvas';
import { interfaceScreen } from './utils/skadi-interface';
import { withScreenshotsOnTestFail } from './utils/screenshots';

test.use({ addonEnabled: false });
withScreenshotsOnTestFail();

for (const [width, height, language] of [
  [1280, 768, 'en'],
  [568, 320, 'ru'],
] as const) {
  // Case: ../testcases/skadi-116-shop-settings.md
  test(`SKADI-116: shop keeps Settings and Mail accessible at ${width}×${height}`, async ({
    page,
    context,
  }, info) => {
    await page.setViewportSize({ width, height });
    await context.addCookies([{ name: 'lng', value: language, url: process.env.SKADI_URL! }]);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(
      new URL('/screen-preview?embedded=1&screen=shop-sticks', process.env.SKADI_URL).href
    );
    await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
    const ui = canvasUi(page);
    const russian = language === 'ru';
    const settings = ui.getByRole('button', {
      name: russian ? 'Настройки' : 'Settings',
      exact: true,
    });
    const mail = ui.getByRole('button', { name: russian ? 'Почта' : 'Mail', exact: true });
    const dialog = ui.getByRole('dialog', {
      name: russian ? 'Настройки игры' : 'Game settings',
      exact: true,
    });
    const checkHeader = async (refill = false) => {
      await expect(settings).toBeInViewport();
      await expect(mail).toBeInViewport();
      const controls = await ui.all();
      const names = [
        'menu-back',
        'ticket-SILVER',
        'ticket-GOLD',
        'coin-count',
        'gem-count',
        'messages-open',
        'game-settings',
      ];
      if (refill) names.push('refill-coins');
      const buttons = names
        .map((name) => {
          const control = controls.find((item) => item.name === name)!;
          expect(control).toMatchObject({ visible: true, inViewport: true, enabled: true });
          return control.bounds;
        })
        .sort((a, b) => a.x - b.x);
      for (let i = 1; i < buttons.length; i++)
        expect(buttons[i].x).toBeGreaterThan(buttons[i - 1].x + buttons[i - 1].width);
      const gear = await settings.boundingBox();
      const envelope = await mail.boundingBox();
      expect(envelope.x + envelope.width).toBeLessThan(gear.x);
    };
    for (const [en, ru] of [
      ['Riichi sticks', 'Палочки риичи'],
      ['Tile backs', 'Рубашки тайлов'],
      ['Backgrounds', 'Фоны'],
      ['Table surfaces', 'Поверхности стола'],
      ['Magic tools', 'Волшебные инструменты'],
    ]) {
      const tab = ui.getByRole('tab', { name: russian ? ru : en, exact: true });
      await tab.click();
      await expect(tab).toHaveAttribute('aria-selected', 'true');
      await checkHeader();
      await settings.click();
      await expect(dialog).toBeVisible();
      await ui
        .getByRole('button', {
          name: russian ? 'Закрыть настройки' : 'Close settings',
          exact: true,
        })
        .click();
      await expect(dialog).toBeHidden();
      await interfaceScreen(page, 'shop');
      await expect(tab).toHaveAttribute('aria-selected', 'true');
    }
    await page.screenshot({
      path: info.outputPath(`shop-settings-${language}-${width}x${height}.png`),
    });
    // The refill button is the widest shop header state.
    await page.evaluate(async () => {
      const path = '/app/testing/sceneInspection.ts';
      const scene = (await import(path)).currentScene();
      const state = scene.state();
      state.account.coins = 0;
      scene.client.update(JSON.stringify(state), performance.now());
    });
    await expect(
      ui.getByRole('button', {
        name: russian ? 'Пополнить 1 000 монет' : 'Refill 1,000 coins',
        exact: true,
      })
    ).toBeVisible();
    await checkHeader(true);
    await mail.click();
    await interfaceScreen(page, 'messages');
    await expect(settings).toBeInViewport();
  });
}
