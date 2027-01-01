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

test.use({ addonEnabled: false, hasTouch: true });

for (const [width, height, input] of [
  [568, 320, 'wheel'],
  [640, 360, 'touch'],
  [1280, 576, 'keyboard'],
] as const) {
  // Case: ../testcases/skadi-112-mail-scrolling.md
  test(`SKADI-112: complete mail scrolls with ${input} at ${width}×${height}`, async ({
    page,
    context,
  }, info) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(new URL('/screen-preview?embedded=1&screen=home', process.env.SKADI_URL).href);
    await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
    await page.evaluate(async () => {
      const path = '/app/testing/sceneInspection.ts';
      const scene = (await import(path)).currentScene();
      const state = scene.state();
      state.screen = 'messages';
      state.inbox = Array.from({ length: 20 }, (_, id) => ({
        id,
        subject: `Message ${id}`,
        date: 'Today',
        read: true,
      }));
      state.message = {
        id: 1,
        subject: 'A long message with gifts',
        date: 'Today',
        resources: { coins: 125, gems: 7, silverTickets: 2, goldTickets: 1 },
        blocks: [
          ...Array.from({ length: 30 }, (_, id) => ({
            kind: 'text',
            runs: [{ text: `Paragraph ${id}: the message continues below the visible pane.` }],
          })),
          { kind: 'text', runs: [{ text: 'End of the letter.' }] },
        ],
      };
      scene.client.update(JSON.stringify(state), performance.now());
    });
    const ui = canvasUi(page);
    const control = async (name: string) => (await ui.all()).find((item) => item.name === name)!;
    const value = async () => Number((await control('message-detail-scrollbar')).value);
    const maximum = () =>
      page
        .locator('.applicationCanvas')
        .evaluate(
          (canvas: any) =>
            canvas.skadiControls().find((item: any) => item.name === 'message-detail-scrollbar')
              .max as number
        );
    const claim = ui.getByRole('button', { name: 'Claim all gifts', exact: true });
    await expect.poll(value).toBe(0);
    await expect(claim).not.toBeInViewport();
    const detail = (await control('message-detail')).bounds;
    if (input === 'wheel') {
      await page.mouse.move(detail.x + detail.width / 2, detail.y + detail.height / 2);
      await page.mouse.wheel(0, 10000);
    } else if (input === 'touch') {
      const touch = await context.newCDPSession(page);
      let dragging = false;
      try {
        const from = { x: detail.x + detail.width / 2, y: detail.y + detail.height * 0.9 };
        const to = { ...from, y: detail.y + detail.height * 0.1 };
        for (let swipe = 0; swipe < 10 && (await value()) < (await maximum()); swipe++) {
          const before = await value();
          await touch.send('Input.dispatchTouchEvent', {
            type: 'touchStart',
            touchPoints: [from],
          });
          dragging = true;
          await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [to] });
          await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
          dragging = false;
          await expect.poll(value).toBeGreaterThan(before);
        }
      } finally {
        if (dragging)
          await touch.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
        await touch.detach();
      }
    } else {
      await page.locator('.applicationCanvas').focus();
      await page.keyboard.press('Shift+Tab');
      await expect.poll(async () => (await control('message-detail-scrollbar')).focused).toBe(true);
      await page.keyboard.press('Shift+Tab');
      await expect(claim).toBeFocused();
    }
    if (input === 'keyboard') await expect.poll(value).toBeGreaterThan(0);
    else await expect.poll(value).toBe(await maximum());
    await expect(claim).toBeInViewport();
    await expect(ui.getByText('End of the letter.', { exact: true })).toBeInViewport();
    for (const id of ['coins', 'gems', 'silver', 'gold']) {
      const gift = await control(`message-gift-${id}`);
      expect(gift).toMatchObject({ visible: true, inViewport: true });
      expect(gift.bounds.y).toBeGreaterThanOrEqual(detail.y);
      expect(gift.bounds.y + gift.bounds.height).toBeLessThanOrEqual((await claim.boundingBox()).y);
    }
    expect(Number((await control('messages-scrollbar')).value)).toBe(0);
    const button = await claim.boundingBox();
    expect(button.y + button.height).toBeLessThanOrEqual(height);
    await page.screenshot({ path: info.outputPath(`mail-${input}-${width}x${height}.png`) });

    // Resizing retains the document position; selecting another letter starts at its top.
    await page.setViewportSize({ width: 896, height: 300 });
    await expect(claim).toBeInViewport();
    await expect.poll(async () => (await value()) <= (await maximum())).toBe(true);
    await page.evaluate(async () => {
      const path = '/app/testing/sceneInspection.ts';
      const scene = (await import(path)).currentScene();
      const state = scene.state();
      state.message.id = 2;
      scene.client.update(JSON.stringify(state), performance.now());
    });
    await expect.poll(value).toBe(0);
    await expect(ui.getByText('A long message with gifts', { exact: true })).toBeInViewport();
    await expect(claim).not.toBeInViewport();
    await page.evaluate(async () => {
      const path = '/app/testing/sceneInspection.ts';
      const scene = (await import(path)).currentScene();
      const state = scene.state();
      state.message.id = 3;
      state.message.blocks = [{ kind: 'text', runs: [{ text: 'A short letter.' }] }];
      scene.client.update(JSON.stringify(state), performance.now());
    });
    await expect(claim).toBeInViewport();
    await expect(ui.getByText('A short letter.', { exact: true })).toBeInViewport();
    await expect
      .poll(async () => (await ui.all()).some((item) => item.name === 'message-detail-scrollbar'))
      .toBe(false);
  });
}
