/* This file is part of Pantheon. SPDX-License-Identifier: GPL-3.0-or-later */

import { test } from './utils/addon-test';
import { canvasUi, expect } from './utils/skadi-canvas';
import { advanceSkadiTime } from './utils/skadi-clock';
import { withScreenshotsOnTestFail } from './utils/screenshots';

withScreenshotsOnTestFail();

for (const width of [1280, 640]) {
  test.describe(`friendly link at ${width}px`, () => {
    test.use({ viewport: { width, height: width * 0.6 }, hasTouch: width === 640 });
    test('link and copied icons retain hints and reset five seconds after the latest copy', async ({
      page,
    }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.clock.install({ time: new Date('2026-07-01T12:00:00Z') });
      await page.addInitScript(() => {
        (window as any).__friendlyCopies = [];
        Object.defineProperty(navigator, 'clipboard', {
          configurable: true,
          value: {
            writeText: async (value: string) => {
              (window as any).__friendlyCopies.push({ value, at: Date.now() });
            },
          },
        });
      });
      await page.goto(
        new URL('/screen-preview?embedded=1&screen=friendly', process.env.SKADI_URL).href
      );
      await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
      await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 1000));
      const ui = canvasUi(page);
      const copy = ui.getByRole('button', { name: 'Copy join link', exact: true });
      const copied = ui.getByRole('button', { name: 'Join link copied', exact: true });
      const bounds = await copy.boundingBox();
      expect(bounds.width).toBe(bounds.height);
      expect(bounds.width).toBeCloseTo((72 * width) / 1280, 0);
      const paint = () =>
        page.evaluate(() => {
          void (window as any).__skadiUi.frame();
        });
      const icon = async () =>
        (await ui.all()).find((control) => control.name === 'friendly-link-icon') as unknown as {
          asset: string;
        };
      const noCaption = async () => {
        const controls = await ui.all();
        const button = controls.find((control) => control.name === 'friendly-link')!;
        expect(
          controls.filter(
            (control) => control.role === 'text' && control.ancestors.includes(button.id)
          )
        ).toEqual([]);
      };
      expect((await icon()).asset).toBe('link.svg');
      await noCaption();
      await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
      await page.clock.runFor(700);
      await expect(ui.getByRole('tooltip', { name: 'Copy join link', exact: true })).toBeVisible();
      await copy.click();
      await paint();
      await paint();
      await expect(copied).toBeVisible();
      expect((await icon()).asset).toBe('ready.svg');
      expect(await copied.boundingBox()).toEqual(bounds);
      await noCaption();
      const first = await page.evaluate(
        () => (window as any).__friendlyCopies[0] as { value: string; at: number }
      );
      expect(new URL(first.value).searchParams.get('friendly')).toMatch(/^[a-f0-9-]{36}$/);
      await page.mouse.move(bounds.x + bounds.width / 2 + 1, bounds.y + bounds.height / 2);
      await page.clock.runFor(700);
      await expect(
        ui.getByRole('tooltip', { name: 'Join link copied', exact: true })
      ).toBeVisible();
      const advanceTo = async (time: number) => {
        const now = await page.evaluate(() => Date.now());
        expect(time).toBeGreaterThanOrEqual(now);
        await advanceSkadiTime(page, time - now);
      };
      await advanceTo(first.at + 3000);
      if (width === 640)
        await page.touchscreen.tap(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
      else await copied.click();
      await paint();
      await paint();
      const second = await page.evaluate(
        () => (window as any).__friendlyCopies[1] as { value: string; at: number }
      );
      expect(second.value).toBe(first.value);
      await advanceTo(first.at + 5000);
      await expect(copied).toBeVisible();
      await advanceTo(second.at + 4999);
      await expect(copied).toBeVisible();
      await page.screenshot({ path: test.info().outputPath('friendly-link-copied-icon.png') });
      await advanceTo(second.at + 5000);
      await expect(copy).toBeVisible();
      expect((await icon()).asset).toBe('link.svg');
      await noCaption();
      await page.screenshot({ path: test.info().outputPath('friendly-link-icon.png') });
    });
  });
}
