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
import { canvasUi, expect } from './utils/skadi-canvas';
import type { Page } from '@playwright/test';

async function paintedInput(page: Page, caret: number) {
  await page.evaluate(() => window.__skadiUi.frame());
  return page.evaluate(async (index) => {
    const path = '/app/testing/sceneInspection.ts';
    const scene = (await import(path)).currentScene();
    const controls = JSON.parse(scene.client.controls());
    const field = controls.find((control: any) => control.name === 'compose');
    const text = controls.find((control: any) => control.semanticName === 'compose-text');
    const canvas = scene.client.interface_canvas();
    const context = canvas.getContext('2d')!;
    const ratio = canvas.width / 1280;
    const [x, y, width] = field.rect;
    const left = Math.ceil((x + 3) * ratio);
    const top = Math.ceil((y + 9) * ratio);
    const scanWidth = Math.floor((width - 6) * ratio);
    const scanHeight = Math.floor((y + 39) * ratio) - top;
    const { data } = context.getImageData(left, top, scanWidth, scanHeight);
    const columns: number[] = [];
    for (let column = 0; column < scanWidth; column++) {
      let ink = 0;
      for (let row = 0; row < scanHeight; row++) {
        const offset = (row * scanWidth + column) * 4;
        if (
          data[offset] > 80 &&
          Math.abs(data[offset] - data[offset + 1]) < 12 &&
          Math.abs(data[offset + 1] - data[offset + 2]) < 20
        )
          ink++;
      }
      // The caret is taller than the text. Read its actual Canvas pixels.
      if (ink >= scanHeight - 1) columns.push(left + column + 0.5);
    }
    context.save();
    const pixels = Math.ceil(22 * ratio);
    context.font = `${pixels}px 'Alice Regular',sans-serif`;
    const prefix = Array.from(field.value as string)
      .slice(0, index)
      .join('');
    const advance = context.measureText(prefix).width / ratio;
    context.restore();
    return {
      caret: columns.length
        ? columns.reduce((sum, value) => sum + value, 0) / columns.length / ratio
        : null,
      expected: text.rect[0] + advance,
      textLeft: text.rect[0] as number,
      homeLeft: Math.ceil((x + 11) * ratio) / ratio,
      fieldLeft: x as number,
      fieldRight: (x + width) as number,
      font: text.fontSize as number,
      expectedFont: pixels / ratio,
      ratio,
    };
  }, caret);
}

test('chat keeps fixed-size text and scrolls it to reveal the actual caret', async ({
  page,
}, info) => {
  test.setTimeout(90_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(
    new URL('/screen-preview?embedded=1&screen=event-lobby', process.env.SKADI_URL).href
  );
  await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
  const message = canvasUi(page).getByLabel('Message', { exact: true });
  const check = async (index: number) => {
    const input = await paintedInput(page, index);
    expect(input.font).toBeCloseTo(input.expectedFont, 5);
    expect(input.caret).not.toBeNull();
    expect(Math.abs(input.caret! - input.expected) * input.ratio).toBeLessThan(2);
    expect(input.caret!).toBeGreaterThan(input.fieldLeft + 8);
    expect(input.caret!).toBeLessThan(input.fieldRight - 8);
    return input;
  };
  for (const width of [1280, 960, 640]) {
    await page.setViewportSize({ width, height: width === 640 ? 420 : 800 });
    const short = 'Wide W café 😀 iii';
    await message.fill(short);
    const fitting = await check(Array.from(short).length);
    expect(fitting.textLeft).toBeCloseTo(fitting.homeLeft, 5);

    const draft = 'Wide W café 😀 narrow iii '.repeat(5);
    const length = Array.from(draft).length;
    await message.fill(draft);
    const end = await check(length);
    expect(end.textLeft).toBeLessThan(end.homeLeft);
    await message.press('ArrowLeft');
    const next = await check(length - 1);
    expect(next.textLeft).toBe(end.textLeft);
    for (let i = 1; i < 60; i++) await page.keyboard.press('ArrowLeft');
    const left = await check(length - 60);
    expect(left.textLeft).toBeGreaterThan(end.textLeft);
    await message.press('Home');
    const home = await check(0);
    expect(home.textLeft).toBeCloseTo(home.homeLeft, 5);
    for (let i = 0; i < 60; i++) await page.keyboard.press('ArrowRight');
    const right = await check(60);
    expect(right.textLeft).toBeLessThan(home.textLeft);
    await message.press('End');
    await check(length);
    await page.screenshot({ path: info.outputPath(`chat-scroll-end-${width}.png`) });
  }
});
