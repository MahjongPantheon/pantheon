/* This file is part of Pantheon. SPDX-License-Identifier: GPL-3.0-or-later */

import { type Page } from '@playwright/test';
import { test } from './utils/addon-test';
import { canvasUi, expect, type CanvasLocator } from './utils/skadi-canvas';
import { withScreenshotsOnTestFail } from './utils/screenshots';
import { advanceSkadiTime, pauseSkadiTime } from './utils/skadi-clock';

withScreenshotsOnTestFail();

async function open(page: Page, screen = 'game-actions') {
  await page.clock.install();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => {
    localStorage.setItem('skadi.snowEnabled', 'false');
    localStorage.setItem('skadi.sakuraEnabled', 'false');
  });
  await page.goto(
    new URL(`/screen-preview?embedded=1&screen=${screen}`, process.env.SKADI_URL).href
  );
  await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
  await pauseSkadiTime(page);
}

async function center(control: CanvasLocator) {
  await expect(control).toBeVisible();
  const bounds = await control.boundingBox();
  return { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 };
}

for (const width of [640, 1280]) {
  test(`hover explains automation and toolbar icons within the ${width}px viewport`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: width * 0.6 });
    await open(page);
    const ui = canvasUi(page);
    for (const name of [
      'Automatic sorting',
      'Automatic winning',
      'Automatic pass of melds',
      'Automatic draw and discard',
      'Settings',
    ]) {
      const control = ui.getByRole('button', { name, exact: true });
      const pressed = await control.getAttribute('aria-pressed');
      const point = await center(control);
      await page.mouse.move(point.x, point.y);
      await advanceSkadiTime(page, 650);
      const hint = ui.getByRole('tooltip', { name, exact: true });
      await expect(hint).toBeVisible();
      const box = await hint.boundingBox();
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.y).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
      expect(box.y + box.height).toBeLessThanOrEqual(width * 0.6);
      await expect(control).toHaveAttribute('aria-pressed', pressed!);
      await page.mouse.move(width / 2, 5);
      await advanceSkadiTime(page, 16);
      await expect(ui.getByRole('tooltip')).toHaveCount(0);
    }
  });
}

test('disabled replay transport still explains its icon without moving playback', async ({
  page,
}) => {
  await open(page, 'replay-table');
  await page.locator('.applicationCanvas').evaluate(async (element) => {
    const path = '/app/testing/replayPreview.ts';
    const { previewReplay } = await import(path);
    const canvas = element as HTMLCanvasElement & { skadiApply(state: unknown): void };
    canvas.skadiApply({ playback: previewReplay('sparrow') });
  });
  const ui = canvasUi(page);
  const previous = ui.getByRole('button', { name: 'Previous round', exact: true });
  await expect(previous).toBeDisabled();
  const point = await center(previous);
  await page.mouse.move(point.x, point.y);
  await advanceSkadiTime(page, 650);
  await expect(ui.getByRole('tooltip', { name: 'Previous round', exact: true })).toBeVisible();
  await page.mouse.click(point.x, point.y);
  await advanceSkadiTime(page, 16);
  await expect(previous).toBeDisabled();
  await expect(ui.getByRole('tooltip')).toHaveCount(0);
});

test('menu icon hints explain the current controls and currency shop entry', async ({ page }) => {
  await open(page, 'home');
  const ui = canvasUi(page);
  for (const [name, hint] of [
    ['My team', 'My team'],
    ['Wishing crystals: 12', 'Wishing crystals: 12 · Shop'],
    ['Mail', 'Mail'],
  ]) {
    const point = await center(ui.getByRole('button', { name, exact: true }));
    await page.mouse.move(point.x, point.y);
    await advanceSkadiTime(page, 650);
    await expect(ui.getByRole('tooltip', { name: hint, exact: true })).toBeVisible();
  }
});

test.describe('touch explanations', () => {
  test.use({ hasTouch: true });
  test('holding explains without toggling or opening; short taps still act once', async ({
    page,
  }) => {
    await open(page);
    const ui = canvasUi(page);
    const touch = await page.context().newCDPSession(page);
    for (const name of ['Automatic winning', 'Settings']) {
      const control = ui.getByRole('button', { name, exact: true });
      const pressed = await control.getAttribute('aria-pressed');
      const point = await center(control);
      await touch.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: [{ ...point, id: 1 }],
      });
      await advanceSkadiTime(page, 650);
      await expect(ui.getByRole('tooltip', { name, exact: true })).toBeVisible();
      await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await expect(control).toHaveAttribute('aria-pressed', pressed!);
      await expect(ui.getByRole('button', { name: 'Close settings', exact: true })).toHaveCount(0);
      await page.touchscreen.tap(point.x, point.y);
      await advanceSkadiTime(page, 16);
      await expect(ui.getByRole('tooltip')).toHaveCount(0);
      if (name === 'Settings') {
        await expect(ui.getByRole('button', { name: 'Close settings', exact: true })).toBeVisible();
      } else {
        await expect(control).toHaveAttribute('aria-pressed', String(pressed !== 'true'));
      }
    }
    await touch.detach();
  });
});
