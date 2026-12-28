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
import { stickerOverflow } from './utils/skadi-sticker-overflow';

for (const [screen, name, setup] of [
  ['characters', 'character-list-scrollbar', ''],
  ['characters', 'history-scrollbar', 'story'],
  ['events', 'events-scrollbar', ''],
  ['profile', 'gaming-profile-scrollbar', ''],
  ['achievements', 'gaming-profile-achievements-scrollbar', 'achievements'],
  ['shop-backgrounds', 'shop-background-scrollbar', ''],
  ['watch-list', 'watch-scrollbar', ''],
  ['home', 'messages-scrollbar', 'messages'],
  ['home', 'message-detail-scrollbar', 'messages'],
  ['event-lobby', 'chat-scrollbar', 'chat'],
  ['game-stickers', 'stickers-scrollbar', ''],
  ['replay-rounds', 'replay-rounds-scrollbar', ''],
  ['replay-table', 'replay-wall-scroll', 'wall'],
  ['silver', 'ticket-scrollbar', 'ticket'],
  ['game-actions', 'meld-choices-scrollbar', 'melds'],
] as const) {
  test(`${name} uses the shared violet handle and scrolls its own container`, async ({
    page,
  }, info) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    if (screen === 'game-stickers') await stickerOverflow(page);
    await page.goto(
      new URL(`/screen-preview?embedded=1&screen=${screen}`, process.env.SKADI_URL).href
    );
    await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
    if (setup === 'achievements')
      await canvasUi(page).getByRole('tab', { name: 'Achievements', exact: true }).click();
    if (setup === 'wall') {
      await canvasUi(page).getByRole('button', { name: 'Pause', exact: true }).click();
      await canvasUi(page).getByRole('button', { name: 'Show wall', exact: true }).click();
    } else if (setup) {
      await page.evaluate(async (kind) => {
        const path = '/app/testing/sceneInspection.ts';
        const scene = (await import(path)).currentScene();
        const state = scene.state();
        if (kind === 'story') {
          state.collection.characters.find((item: any) => item.id === state.viewed).history =
            'A character story that needs its own scroll position. '.repeat(100);
        } else if (kind === 'messages') {
          state.screen = 'messages';
          state.inbox = Array.from({ length: 20 }, (_, id) => ({
            id,
            subject: `Message ${id}`,
            date: 'Today',
            read: true,
          }));
          state.message = {
            id: 1,
            subject: 'A long message',
            date: 'Today',
            resources: {},
            blocks: Array.from({ length: 60 }, () => ({
              kind: 'text',
              runs: [{ text: 'A paragraph inside the selected message.' }],
            })),
          };
        } else if (kind === 'chat') {
          state.chat = Array.from({ length: 60 }, (_, id) => ({
            from: 101,
            title: 'Preview player',
            message: `Chat message ${id}`,
          }));
        } else if (kind === 'ticket') {
          state.error = 'A long tea-order notice inside the scrollable ticket panel. '.repeat(100);
        } else if (kind === 'melds') {
          state.currentRound.actions.canDoChi = Array.from({ length: 6 }, () => [4, 8]);
        } else if (kind === 'achievements') {
          state.profile.achievements = Array.from({ length: 24 }, (_, id) => ({
            id: `scroll-achievement-${id}`,
            category: 'Matches',
            title: `Achievement ${id}`,
            progress: 1,
            target: 10,
          }));
        }
        scene.client.update(JSON.stringify(state), performance.now());
      }, setup);
    }
    if (setup === 'melds')
      await canvasUi(page).getByRole('button', { name: 'Chi', exact: true }).click();
    const raw = (id: string) =>
      page
        .locator('.applicationCanvas')
        .evaluate(
          (canvas: any, key) => canvas.skadiControls().find((item: any) => item.name === key),
          id
        );
    await expect.poll(async () => (await raw(name))?.role).toBe('scrollbar');
    const bar = await raw(name);
    expect(bar.max).toBeGreaterThan(0);
    const horizontal = bar.metadata.orientation === 'horizontal';
    const siblingValues = async () =>
      (await canvasUi(page).all())
        .filter((item) => item.role === 'scrollbar' && item.name !== name)
        .map((item) => [item.name, item.value]);
    const siblings = await siblingValues();
    const firstThumb = (await raw(`${name}-thumb`)).bounds;
    expect((await raw(`${name}-thumb`)).color).toBe('#C5AFE3');
    await page.mouse.click(
      firstThumb.x + firstThumb.width / 2,
      firstThumb.y + firstThumb.height / 2
    );
    await page.keyboard.press('Home');
    await expect.poll(async () => (await raw(name)).value).toBe(0);
    const thumb = (await raw(`${name}-thumb`)).bounds;
    const start = { x: thumb.x + thumb.width / 2, y: thumb.y + thumb.height / 2 };
    const track = bar.bounds;
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    try {
      await page.mouse.move(
        horizontal ? track.x + track.width : start.x,
        horizontal ? start.y : track.y + track.height,
        { steps: 4 }
      );
      await expect.poll(async () => (await raw(name)).value).toBeCloseTo(bar.max, 5);
    } finally {
      await page.mouse.up();
    }
    expect(await siblingValues()).toEqual(siblings);
    await page.keyboard.press('Home');
    await expect.poll(async () => (await raw(name)).value).toBe(0);
    const current = (await raw(`${name}-thumb`)).bounds;
    await page.mouse.move(current.x + current.width / 2, current.y + current.height / 2);
    await page.mouse.wheel(horizontal ? 120 : 0, horizontal ? 0 : 120);
    await expect.poll(async () => (await raw(name)).value).toBeGreaterThan(0);
    await page.keyboard.press('End');
    await expect.poll(async () => (await raw(name)).value).toBeCloseTo(bar.max, 5);
    if (!horizontal) {
      await page.keyboard.press('Home');
      await expect.poll(async () => (await raw(name)).value).toBe(0);
      const canvas = (await page.locator('.applicationCanvas').boundingBox())!;
      const scale = canvas.width / 1280;
      const at = { x: track.x - 10 * scale, y: track.y + track.height * 0.65 };
      await page.mouse.move(at.x, at.y);
      await page.mouse.down();
      let settled = 43;
      try {
        for (const distance of [40, 42, 44, 43]) {
          await page.mouse.move(at.x, at.y - distance * scale);
          await expect
            .poll(async () => Math.abs((await raw(name)).value - distance))
            .toBeLessThan(1);
        }
        if (name === 'history-scrollbar') {
          await page.mouse.move(canvas.x + 100 * scale, at.y - 45 * scale);
          await expect.poll(async () => (await raw(name)).value).toBe(45);
          settled = 45;
        }
      } finally {
        await page.mouse.up();
      }
      await page.evaluate(() => window.__skadiUi.frame());
      await expect.poll(async () => (await raw(name)).value).toBe(settled);
      expect(await siblingValues()).toEqual(siblings);
    }
    await page.screenshot({ path: info.outputPath(`${name}.png`) });
  });
}
