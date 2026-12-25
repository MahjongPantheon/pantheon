/*
 * This file is part of Pantheon.
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { test } from './utils/addon-test';
import { expect } from '@playwright/test';
import { canvasUi } from './utils/skadi-canvas';

test('SK-08: furiten belongs to the active table, not round or session results', async ({
  page,
}) => {
  await page.goto(
    new URL('/screen-preview?embedded=1&screen=game-furiten', process.env.SKADI_URL).href
  );
  await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true', {
    timeout: 30_000,
  });
  const visible = (name: string) =>
    canvasUi(page)
      .all()
      .then((items) => items.some((item) => item.name === name && item.visible));
  await expect.poll(() => visible('hud-furiten')).toBe(true);
  await page.evaluate(() => window.__skadiSceneTest.previewRoundResult('ron', false, true));
  await expect.poll(() => visible('round-results-title')).toBe(true);
  await expect.poll(() => visible('hud-furiten')).toBe(false);
  await page.evaluate(() => window.__skadiSceneTest.finishSession(false));
  await expect.poll(() => visible('hud-furiten')).toBe(false);
  await page.reload();
  await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
  await expect.poll(() => visible('hud-furiten')).toBe(true);
});
