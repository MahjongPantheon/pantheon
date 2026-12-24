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

import { test } from './utils/addon-test';
import { expect } from './utils/skadi-canvas';
import { clickInterface, interfaceScreen } from './utils/skadi-interface';

test('SKADI-099: opening the team screen reuses raster avatars without SVG measuring frames', async ({
  page,
}, info) => {
  test.setTimeout(60000);
  await page.setViewportSize({ width: 1280, height: 768 });
  await page.goto(
    new URL('/screen-preview?embedded=1&screen=home-code', process.env.SKADI_URL).href
  );
  await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
  await interfaceScreen(page, 'home');
  await page.evaluate(() => {
    const measurements = {
      encodedAvatars: 0,
      rasterAvatars: 0,
      frameGaps: [] as number[],
      longFrames: [] as number[],
      running: true,
    };
    const draw = CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage = function (
      source: CanvasImageSource,
      ...coordinates: number[]
    ) {
      if ('src' in source && String(source.src).includes('Avatar')) {
        if (source instanceof HTMLImageElement) measurements.encodedAvatars++;
        if (source instanceof ImageBitmap) measurements.rasterAvatars++;
      }
      Reflect.apply(draw, this, [source, ...coordinates]);
    };
    const observer = new PerformanceObserver((entries) => {
      measurements.longFrames.push(...entries.getEntries().map((entry) => entry.duration));
    });
    observer.observe({ type: 'long-animation-frame' });
    let previous: number | undefined;
    const frame = (time: number) => {
      if (!measurements.running) return;
      if (previous !== undefined) measurements.frameGaps.push(time - previous);
      previous = time;
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
    Object.assign(window, {
      selectorMeasurements: () => {
        measurements.running = false;
        CanvasRenderingContext2D.prototype.drawImage = draw;
        observer.disconnect();
        return measurements;
      },
    });
  });
  await clickInterface(page, 'characters-open');
  await interfaceScreen(page, 'characters');
  // Capture the first paint and the complete portrait/header entrance animation.
  await page.waitForTimeout(1000);
  const measurements = await page.evaluate(() =>
    (
      window as unknown as {
        selectorMeasurements(): {
          encodedAvatars: number;
          rasterAvatars: number;
          frameGaps: number[];
          longFrames: number[];
        };
      }
    ).selectorMeasurements()
  );
  const measuringFrames = await page.locator('iframe[data-babylon-svg-source]').count();
  const report = {
    ...measurements,
    measuringFrames,
    maximumFrameGap: Math.max(...measurements.frameGaps),
  };
  console.log('Selector performance:', JSON.stringify(report));
  await info.attach('selector-performance', {
    body: JSON.stringify(report),
    contentType: 'application/json',
  });
  await page.screenshot({ path: info.outputPath('team.png') });
  expect(measuringFrames).toBe(0);
  expect(measurements.encodedAvatars).toBe(0);
  expect(measurements.rasterAvatars).toBeGreaterThan(0);
});
