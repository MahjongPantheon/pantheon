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

import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from '@playwright/test';
import dotenv from 'dotenv';

dotenv.config({ path: '/env/.env.e2e', quiet: true });
dotenv.config({ path: '.env.e2e.local', quiet: true });
const label = process.argv[2] ?? 'capture';
if (!/^[a-zA-Z0-9_-]+$/.test(label)) throw new Error('Use a simple profile label');
const scenario = process.argv[3] ?? 'initial-deal';
if (!['initial-deal', 'late-round', 'menu'].includes(scenario))
  throw new Error('Use initial-deal, late-round or menu as the profile scenario');
const output = resolve('profiles.local', label);
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage({
    viewport: { width: 960, height: 720 },
    deviceScaleFactor: 1,
  });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  if (scenario === 'menu') {
    await page.goto(
      new URL('/screen-preview?embedded=1&screen=characters', process.env.SKADI_URL).href
    );
    await page.waitForFunction(
      () => document.querySelector('#skadi-root')?.getAttribute('data-preview-ready') === 'true'
    );
    const inspection = await page.request.get(
      new URL('/app/testing/clickRippleInspection.ts', process.env.SKADI_URL).href
    );
    const engineStore = (await inspection.text()).match(/from ["']([^"']+)["']/)[1];
    await page.evaluate(async (path) => {
      const { EngineStore } = await import(path);
      const { attachSceneProfiler } = await import('/app/testing/sceneProfiler.ts');
      const scene = EngineStore.LastCreatedScene;
      const texture = scene.textures.find((entry) => entry.name === 'skadi_application_ui');
      attachSceneProfiler(scene, scene.getEngine(), { snapshot: { busy: false }, pendingCount: 0 });
      let gui = { draws: 0, layouts: 0 };
      texture.onEndRenderObservable.add(() => {
        gui.draws++;
        gui.layouts += texture.numLayoutCalls;
      });
      window.__skadiMenuProfile = {
        choose(id) {
          texture
            .getControlByName('view-' + id)
            .onPointerClickObservable.notifyObservers({ buttonIndex: 0 });
        },
        ready(id) {
          const image = texture.getControlByName('menu-portrait');
          return image.isLoaded && image.source?.includes(id + '.avif');
        },
        reset() {
          gui = { draws: 0, layouts: 0 };
        },
        snapshot() {
          return gui;
        },
      };
    }, engineStore);
    // Warm both portraits before measuring animation, rather than downloads/decoding.
    for (const id of ['female2', 'female1']) {
      await page.evaluate((value) => window.__skadiMenuProfile.choose(value), id);
      await page.waitForFunction((value) => window.__skadiMenuProfile.ready(value), id);
    }
    await page.waitForTimeout(600);
  } else {
    await page.goto(new URL('/__scene-tests__?profile', process.env.SKADI_URL).href);
    await page.waitForFunction(() => window.__skadiPerformance && window.__skadiSceneTest);
    await page.evaluate(() => window.__skadiSceneTest.whenIdle());
    if (scenario !== 'initial-deal')
      await page.evaluate((name) => window.__skadiSceneTest.load(name), scenario);
  }
  const session = await page.context().newCDPSession(page);
  await session.send('Profiler.enable');
  await session.send('Profiler.setSamplingInterval', { interval: 1000 });
  const captures = [];
  for (let run = 0; run < 3; run++) {
    await page.evaluate((menu) => {
      window.__skadiPerformance.reset();
      if (menu) {
        window.__skadiMenuProfile.reset();
        let next = false;
        window.__skadiMenuProfile.timer = setInterval(() => {
          next = !next;
          window.__skadiMenuProfile.choose(next ? 'female2' : 'female1');
        }, 1000);
      }
    }, scenario === 'menu');
    await session.send('Profiler.start');
    await page.waitForTimeout(10_000);
    const { profile } = await session.send('Profiler.stop');
    const metrics = await page.evaluate((menu) => {
      if (menu) clearInterval(window.__skadiMenuProfile.timer);
      return {
        ...window.__skadiPerformance.snapshot(),
        ...(menu ? { gui: window.__skadiMenuProfile.snapshot() } : {}),
      };
    }, scenario === 'menu');
    await writeFile(resolve(output, `idle-${run}.cpuprofile`), JSON.stringify(profile));
    captures.push(metrics);
    console.log(
      JSON.stringify({
        scenario,
        run,
        frames: metrics.totalFrames,
        cpuMs: metrics.cpuMs,
        gapMs: metrics.gapMs,
        drawCalls: Math.max(...metrics.frames.map((frame) => frame.drawCalls)),
        longFrames: metrics.longFrames,
        ...(metrics.gui ? { gui: metrics.gui } : {}),
      })
    );
  }
  await page.screenshot({ path: resolve(output, 'table.png') });
  if (errors.length) throw new Error(errors.join('\n'));
  await writeFile(resolve(output, 'frames.json'), JSON.stringify(captures, null, 2));
  console.log(`Profiles saved to ${output}`);
} finally {
  await browser.close();
}
