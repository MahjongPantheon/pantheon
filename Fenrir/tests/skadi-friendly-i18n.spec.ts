/* This file is part of Pantheon. SPDX-License-Identifier: GPL-3.0-or-later */

import { test } from './utils/addon-test';
import { canvasUi, expect } from './utils/skadi-canvas';
import { withScreenshotsOnTestFail } from './utils/screenshots';

test.use({ addonEnabled: false, viewport: { width: 1280, height: 768 } });
withScreenshotsOnTestFail();

for (const [language, label] of [
  ['en', 'Ready'],
  ['ru', 'Готов'],
  ['be', 'Гатовы'],
  ['de', 'Bereit'],
  ['ko', '준비 완료'],
  ['jp', '準備完了'],
  ['cn', '已准备'],
  ['ema', 'Ready'],
] as const) {
  // Case: ../testcases/skadi-115-friendly-ready-i18n.md
  test(`SKADI-115: friendly Ready button and status use ${language}`, async ({
    page,
    context,
  }, info) => {
    await context.addCookies([{ name: 'lng', value: language, url: process.env.SKADI_URL! }]);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(
      new URL('/screen-preview?embedded=1&screen=friendly', process.env.SKADI_URL).href
    );
    await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
    const ui = canvasUi(page);
    const button = ui.getByRole('button', { name: label, exact: true });
    await expect(button).toBeInViewport();
    await expect(button).toHaveAttribute('aria-pressed', 'false');
    const badge = async (slot: number) =>
      (await ui.all()).find((control) => control.name === `friendly-ready-${slot}`);
    await expect.poll(async () => (await badge(1))?.label).toBe(label);
    await button.click();
    await expect(button).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(async () => (await badge(0))?.label).toBe(label);
    if (language === 'ru')
      await page.screenshot({ path: info.outputPath('friendly-ready-ru.png') });
    await button.click();
    await expect(button).toHaveAttribute('aria-pressed', 'false');
    await expect.poll(async () => (await badge(0)) === undefined).toBe(true);
    await expect(button).toBeInViewport();
  });
}
