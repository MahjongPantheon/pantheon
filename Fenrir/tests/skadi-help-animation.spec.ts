/* This file is part of Pantheon. SPDX-License-Identifier: GPL-3.0-or-later */

import { test } from './utils/addon-test';
import { canvasUi, expect } from './utils/skadi-canvas';
import { withScreenshotsOnTestFail } from './utils/screenshots';

withScreenshotsOnTestFail();
test.use({ viewport: { width: 1280, height: 768 } });

test('help centers its caption and fades both ways in 100 ms without repainting', async ({
  page,
}) => {
  const modules: string[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).pathname === '/app/testing/sceneInspection.ts')
      modules.push(request.url());
  });
  await page.clock.install({ time: new Date('2026-07-01T12:00:00Z') });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto(new URL('/screen-preview?embedded=1&screen=home', process.env.SKADI_URL).href);
  await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
  await page.clock.pauseAt(new Date((await page.evaluate(() => Date.now())) + 1000));
  const frame = (measure = false) =>
    page.locator('.applicationCanvas').evaluate(
      async (element, { paths, ink }) => {
        const canvas = element as HTMLCanvasElement & { skadiScene(): any };
        let scene;
        for (const path of paths) {
          const candidate = (await import(path)).currentScene();
          if (candidate?.canvas === canvas) {
            scene = candidate;
            break;
          }
        }
        if (!scene) throw new Error('Active native scene is unavailable');
        scene.client.probe_frames(true);
        void (window as any).__skadiUi.frame();
        const state = canvas.skadiScene();
        const help = state.helpPopups;
        let center = null;
        if (ink) {
          const [x, y, width, height] = help.rect;
          const scale = canvas.width / 1280;
          const w = Math.round(width * scale),
            h = Math.round(height * scale);
          const bytes = new Uint8Array(w * h * 4);
          const gl = canvas.getContext('webgl2')!;
          gl.readPixels(
            Math.round(x * scale),
            canvas.height - Math.round((y + height) * scale),
            w,
            h,
            gl.RGBA,
            gl.UNSIGNED_BYTE,
            bytes
          );
          let left = w,
            right = -1;
          for (let row = 8; row < h - 8; row++) {
            for (let column = 8; column < w - 8; column++) {
              const offset = (row * w + column) * 4;
              if (bytes[offset] > 180 && bytes[offset + 1] > 180 && bytes[offset + 2] > 180) {
                left = Math.min(left, column);
                right = Math.max(right, column);
              }
            }
          }
          if (right < left) throw new Error('No caption ink was rendered');
          center = x + (left + right + 1) / 2 / scale;
        }
        scene.client.probe_frames(false);
        return { help, center, paints: state.paintCounts.skadi_hud };
      },
      { paths: modules, ink: measure }
    );
  const ui = canvasUi(page);
  const team = await ui.getByRole('button', { name: 'My team', exact: true }).boundingBox();
  await page.mouse.move(team.x + team.width / 2, team.y + team.height / 2);
  await page.clock.runFor(599);
  expect((await frame()).help.opacity).toBe(0);
  await page.clock.runFor(1);
  const appearing = await frame();
  expect(appearing.help.opacity).toBe(0);
  await page.clock.runFor(50);
  const middle = await frame();
  expect(middle.help.opacity).toBeCloseTo(0.5, 5);
  expect(middle.help.uploads).toBe(appearing.help.uploads);
  expect(middle.paints).toBe(appearing.paints);
  await page.clock.runFor(50);
  const visible = await frame(true);
  expect(visible.help.opacity).toBe(1);
  expect(
    Math.abs(visible.center! - visible.help.rect[0] - visible.help.rect[2] / 2)
  ).toBeLessThanOrEqual(2);
  expect(visible.paints).toBe(appearing.paints);
  await page.screenshot({ path: test.info().outputPath('centered-help.png') });

  await page.mouse.move(640, 740);
  const disappearing = await frame();
  expect(disappearing.help.opacity).toBe(1);
  await page.clock.runFor(50);
  const fading = await frame();
  expect(fading.help.opacity).toBeCloseTo(0.5, 5);
  expect(fading.paints).toBe(disappearing.paints);
  await page.clock.runFor(50);
  const hidden = await frame();
  expect(hidden.help.opacity).toBe(0);
  expect(hidden.help.visible).toBe(false);
  expect(hidden.help.uploads).toBe(visible.help.uploads);
  expect(hidden.paints).toBe(disappearing.paints);
  await expect(ui.getByRole('tooltip')).toHaveCount(0);

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.mouse.move(team.x + team.width / 2, team.y + team.height / 2);
  await page.clock.runFor(600);
  expect((await frame()).help.opacity).toBe(1);
  await page.mouse.move(640, 740);
  expect((await frame()).help.opacity).toBe(0);
});
