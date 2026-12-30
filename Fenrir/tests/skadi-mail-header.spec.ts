/* This file is part of Pantheon. SPDX-License-Identifier: GPL-3.0-or-later */

import { test } from './utils/addon-test';
import { canvasUi, expect } from './utils/skadi-canvas';
import { interfaceControls } from './utils/skadi-interface';
import { withScreenshotsOnTestFail } from './utils/screenshots';

withScreenshotsOnTestFail();
for (const language of ['en', 'ru'] as const) {
  test(`Mail uses an envelope and centers its right-aligned description in ${language}`, async ({
    page,
    context,
  }, info) => {
    await context.addCookies([{ name: 'lng', value: language, url: process.env.SKADI_URL! }]);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 1280, height: 768 });
    await page.goto(new URL('/screen-preview?embedded=1&screen=home', process.env.SKADI_URL).href);
    await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
    const ui = canvasUi(page);
    const mail = language === 'ru' ? 'Почта' : 'Mail';
    await expect(ui.getByRole('button', { name: mail, exact: true })).toBeVisible();
    const icon = (await interfaceControls(page)).find(
      (control) => control.name === 'messages-open-icon'
    )!;
    expect(icon.asset).toBe('mail.svg');
    expect(icon.naturalWidth).toBeGreaterThan(0);
    await page.locator('.applicationCanvas').evaluate((element: any) => {
      const state = element.skadiState();
      element.skadiApply({ ...state, screen: 'messages', inbox: [], message: null });
    });
    for (const width of [1280, 640]) {
      await page.setViewportSize({ width, height: width === 1280 ? 768 : 480 });
      await expect(ui.getByRole('heading', { name: mail, exact: true })).toBeVisible();
      const description =
        language === 'ru' ? 'Уведомления и сообщения сервера' : 'Server notifications and messages';
      await expect(ui.getByText(description, { exact: true })).toBeVisible();
      const controls = await interfaceControls(page);
      const title = controls.find((control) => control.name === 'messages-title')!;
      const purpose = controls.find((control) => control.name === 'messages-purpose')!;
      const placeholder = controls.find((control) => control.name === 'message-placeholder')!;
      expect(purpose.textAlign).toBe('right');
      expect(purpose.bounds.x).toBeGreaterThan(title.bounds.x + title.bounds.width);
      expect(purpose.bounds.y + purpose.bounds.height / 2).toBeCloseTo(
        title.bounds.y + title.bounds.height / 2,
        0
      );
      expect(placeholder.asset).toBe('mail.svg');
      expect(placeholder.source).toBe(icon.source);
      expect(placeholder.visible).toBe(true);
      await page.screenshot({ path: info.outputPath(`mail-${language}-${width}.png`) });
    }
  });
}
