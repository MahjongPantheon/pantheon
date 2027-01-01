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

import { authUi, chooseLogin } from './utils/skadi-auth';
import { test } from './utils/addon-test';
import { type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { canvasUi, expect } from './utils/skadi-canvas';
import { interfaceScreen } from './utils/skadi-interface';
import { withScreenshotsOnTestFail } from './utils/screenshots';
import { pauseSkadiTime } from './utils/skadi-clock';
import { skadiSceneInspectionModule } from './utils/skadi-hud';

withScreenshotsOnTestFail();

const replay = readFileSync(
  new URL('../../Common/replay/testdata/usual.json', import.meta.url),
  'utf8'
);

type RippleState = {
  ready: boolean;
  duration: number;
  draws: number;
  points: { x: number; y: number; age: number }[];
};
type PixelFrame = { changed: number; peakDelta: number; radius: number; outside: number };
const state = (page: Page) =>
  page
    .locator('.applicationCanvas')
    .evaluate((canvas: HTMLCanvasElement) =>
      (canvas as HTMLCanvasElement & { skadiRipples(): RippleState }).skadiRipples()
    );
const pixels = (page: Page) =>
  page.evaluate(() =>
    (window as unknown as { __ripplePixels: { frames: PixelFrame[] } }).__ripplePixels.frames.at(
      -1
    )!
  );

for (const deviceScaleFactor of [1, 2]) {
  test.describe(`Click ripples at pixel ratio ${deviceScaleFactor}`, () => {
    test.use({
      viewport: { width: 960, height: 768 },
      deviceScaleFactor,
      hasTouch: deviceScaleFactor === 2,
    });
    for (const mode of ['menu', 'replay'] as const) {
      test(`SKADI-077: subtle waves spread and expire without blocking ${mode} input`, async ({
        page,
      }) => {
        test.setTimeout(90_000);
        await page.clock.install();
        await page.addInitScript(() => {
          localStorage.setItem('skadi.snowEnabled', 'false');
          localStorage.setItem('skadi.sakuraEnabled', 'false');
        });
        const errors: string[] = [];
        page.on('pageerror', (error) => errors.push(error.message));
        const ui = canvasUi(page);
        if (mode === 'menu') {
          await page.goto(process.env.SKADI_URL!);
          await interfaceScreen(page, 'login');
        } else {
          const url = new URL('/replay?url=/__ripple-replay__.json', process.env.SKADI_URL);
          await page.route(new URL('/__ripple-replay__.json', url).href, (route) =>
            route.fulfill({ body: replay, contentType: 'application/json' })
          );
          await page.goto(url.href);
          await expect(ui.getByRole('button', { name: 'Show wall', exact: true })).toBeEnabled({
            timeout: 30_000,
          });
        }
        await expect.poll(async () => (await state(page)).ready).toBe(true);
        const scenePath = await skadiSceneInspectionModule(page);
        await expect
          .poll(() =>
            page.evaluate(async (path) => {
              const { client } = (await import(path)).currentScene();
              const controls = window.__skadiUi.controls();
              const transition = controls.find(
                (control) => control.name === 'interface-transition'
              );
              const portrait = controls.find((control) => control.name === 'menu-portrait');
              const transitionComplete =
                !!transition?.metadata &&
                'progress' in transition.metadata &&
                transition.metadata.progress === 1;
              return (
                client.assets_ready() &&
                transitionComplete &&
                (!portrait?.visible || portrait.alpha === 1)
              );
            }, scenePath)
          )
          .toBe(true);
        await pauseSkadiTime(page);
        if (mode === 'replay') {
          await ui.getByRole('button', { name: 'Show wall', exact: true }).click();
          await page.clock.runFor(450);
        }
        // The native login iframe is centered; sample the uncovered canvas beside it.
        const point = mode === 'menu' ? { x: 0.9, y: 0.6 } : { x: 0.25, y: 0.55 };
        await page.evaluate(
          async ({ path, point: samplePoint }) => {
            const { observeClickRipple } = await import(path);
            Object.assign(window, {
              __ripplePixels: observeClickRipple(
                document.querySelector('.applicationCanvas'),
                samplePoint
              ),
            });
          },
          { path: '/app/testing/clickRippleInspection.ts', point }
        );
        await page.clock.runFor(32);
        expect((await pixels(page)).changed).toBe(0);
        const bounds = (await page.locator('.applicationCanvas').boundingBox())!;
        const x = bounds.x + point.x * bounds.width;
        const y = bounds.y + point.y * bounds.height;
        expect(
          await page.evaluate(
            (hit) =>
              document.elementFromPoint(hit.x, hit.y) ===
              document.querySelector('.applicationCanvas'),
            { x, y }
          )
        ).toBe(true);
        if (deviceScaleFactor === 2) await page.touchscreen.tap(x, y);
        else await page.mouse.click(x, y);
        const pressed = await state(page);
        expect(pressed.duration).toBe(400);
        expect(pressed.points).toHaveLength(1);
        expect(pressed.points[0].x).toBeCloseTo(point.x, 3);
        expect(pressed.points[0].y).toBeCloseTo(1 - point.y, 3);
        await page.clock.runFor(80);
        const early = await pixels(page);
        expect(early.changed).toBeGreaterThan(10);
        expect(early.peakDelta).toBeLessThan(40);
        expect(early.outside).toBe(0);
        await page.clock.runFor(80);
        const later = await pixels(page);
        expect(later.radius).toBeGreaterThan(early.radius + 10);
        expect(later.peakDelta).toBeLessThan(40);
        if (deviceScaleFactor === 1)
          await page.screenshot({ path: test.info().outputPath(`${mode}-click-ripple.png`) });
        await page.clock.runFor(260);
        expect((await state(page)).points).toEqual([]);
        expect((await pixels(page)).changed).toBe(0);
        const draws = (await state(page)).draws;
        await page.clock.runFor(100);
        expect((await state(page)).draws).toBe(draws);
        await page.evaluate(() =>
          (window as unknown as { __ripplePixels: { stop(): void } }).__ripplePixels.stop()
        );
        if (mode === 'menu') {
          await chooseLogin(page);
          await authUi(page).getByLabel('Email', { exact: true }).fill('ripple@example.test');
          await expect(authUi(page).getByLabel('Email', { exact: true })).toHaveValue(
            'ripple@example.test'
          );
        } else {
          await expect
            .poll(() =>
              page.evaluate(
                () =>
                  (
                    window as unknown as { __skadiReplay: { state(): { cursor: number } } }
                  ).__skadiReplay.state().cursor
              )
            )
            // Opening draw is automatic; the click advances the first discard.
            .toBe(2);
          await ui.getByRole('button', { name: 'Settings', exact: true }).click();
          await page.clock.runFor(32);
          await expect(ui.getByText('Game settings', { exact: true })).toBeVisible();
        }
        expect(errors).toEqual([]);
      });
    }
  });
}
