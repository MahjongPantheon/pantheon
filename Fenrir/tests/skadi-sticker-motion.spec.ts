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
import { expect, canvasUi } from './utils/skadi-canvas';
import { type Page } from '@playwright/test';
import { advanceSkadiTime, pauseSkadiTime } from './utils/skadi-clock';
import { skadiSceneInspectionModule } from './utils/skadi-hud';

async function prepareSticker(page: Page, sceneModule: string, imagePath: string) {
  await expect
    .poll(
      async () => {
        await page.evaluate(() => window.__skadiUi.frame());
        return page.evaluate(
          async ({ path, image }) => {
            const scene = (await import(path)).currentScene();
            const source = scene.client.loaded_image(image) as HTMLImageElement | null;
            if (!source?.complete || !source.naturalWidth) return false;
            await source.decode();
            return scene.client.assets_ready();
          },
          { path: sceneModule, image: imagePath }
        );
      },
      { intervals: [0] }
    )
    .toBe(true);
  await page.evaluate(() => window.__skadiUi.frame());
}

test('live stickers bypass paused table playback and do not replay from queued packets', async ({
  page,
}) => {
  await page.clock.install();
  await page.goto(new URL('/__scene-tests__', process.env.SKADI_URL).href);
  await page.waitForFunction(() => (window as any).__skadiSceneTest);
  await page.evaluate(() => (window as any).__skadiSceneTest.whenIdle());
  await pauseSkadiTime(page);
  const sceneModule = await skadiSceneInspectionModule(page);
  const imagePath = await page.evaluate(async (path) => {
    const catalogPath = '/@fs/var/www/html/Common/stickers.ts';
    const { currentScene } = await import(path);
    const { stickerCatalog } = await import(catalogPath);
    const scene = currentScene();
    const state = scene.state();
    const player = state.players[0];
    const image = stickerCatalog.find(
      (entry: any) => entry.characterId === player.character.replace(/_bond$/, '')
    );
    scene.client.pause_presentation(true);
    state.currentRound.tilesRemaining--;
    scene.client.update(JSON.stringify(state), performance.now());
    state.stickers = [{ id: 'live-while-paused', player: player.id, stickerId: image.id, image }];
    scene.client.update(JSON.stringify(state), performance.now());
    return `stickers/${image.characterId}/atlas.avif`;
  }, sceneModule);
  await prepareSticker(page, sceneModule, imagePath);
  const stickers = () =>
    page
      .locator('.applicationCanvas')
      .evaluate((canvas: any) =>
        canvas.skadiControls().filter((c: any) => c.name.startsWith('player-sticker-'))
      );
  await page.clock.runFor(160);
  expect(await stickers()).toHaveLength(1);
  await advanceSkadiTime(page, 2300);
  expect(await stickers()).toHaveLength(0);
  await page.evaluate(async (path) => {
    const { currentScene } = await import(path);
    currentScene().client.pause_presentation(false);
  }, sceneModule);
  await page.clock.runFor(500);
  expect(await stickers()).toHaveLength(0);
});

for (const reduced of [false, true])
  test(`stickers hand off immediately between avatar and reaction using cached GPU artwork (${reduced ? 'reduced' : 'full'} motion)`, async ({
    page,
  }) => {
    await page.clock.install();
    await page.emulateMedia({ reducedMotion: reduced ? 'reduce' : 'no-preference' });
    await page.addInitScript(() => {
      (window as any).__hudUploads = 0;
      const upload = WebGL2RenderingContext.prototype.texImage2D;
      WebGL2RenderingContext.prototype.texImage2D = function (...args: any[]) {
        const source = args.at(-1);
        if (
          source instanceof HTMLCanvasElement &&
          source.width === this.canvas.width &&
          source.height === this.canvas.height
        )
          (window as any).__hudUploads++;
        return (upload as any).apply(this, args);
      };
    });
    await page.goto(new URL('/__scene-tests__', process.env.SKADI_URL).href);
    await page.waitForFunction(() => (window as any).__skadiSceneTest);
    await page.evaluate(() => (window as any).__skadiSceneTest.whenIdle());
    await pauseSkadiTime(page);
    const sceneModule = await skadiSceneInspectionModule(page);
    const send = async (side: number, sequence = '') => {
      const imagePath = await page.evaluate(
        async ({ index, tag, path }) => {
          const catalogPath = '/@fs/var/www/html/Common/stickers.ts';
          const { currentScene } = await import(path);
          const { stickerCatalog } = await import(catalogPath);
          const scene = currentScene();
          const state = scene.state();
          const player = state.players[index];
          const image = stickerCatalog.find(
            (entry: any) => entry.characterId === player.character.replace(/_bond$/, '')
          );
          state.stickers = [
            ...(state.stickers ?? []).filter((entry: any) => entry.player !== player.id),
            { id: 'motion-' + index + tag, player: player.id, stickerId: image.id, image },
          ];
          scene.client.update(JSON.stringify(state), performance.now());
          return `stickers/${image.characterId}/atlas.avif`;
        },
        { index: side, tag: sequence, path: sceneModule }
      );
      await prepareSticker(page, sceneModule, imagePath);
    };
    const stickers = () =>
      page
        .locator('.applicationCanvas')
        .evaluate((canvas: any) =>
          canvas.skadiControls().filter((c: any) => c.name.startsWith('player-sticker-'))
        );
    const avatarState = (seat: number) =>
      page
        .locator('.applicationCanvas')
        .evaluate(
          (canvas: any, side: number) =>
            canvas.skadiControls().find((c: any) => c.name === `hud-avatar-${side}`),
          seat
        );
    const avatarVisible = async (side: number) => (await avatarState(side))?.visible;
    const original = await avatarState(0);
    await send(0);
    await page.clock.runFor(64);
    expect(await stickers()).toHaveLength(0);
    const exiting = await avatarState(0);
    expect(exiting.alpha).toBeGreaterThan(0);
    expect(exiting.alpha).toBeLessThan(1);
    if (reduced) expect(exiting.bounds.width).toBe(original.bounds.width);
    else expect(exiting.bounds.width).toBeLessThan(original.bounds.width);
    await page.clock.runFor(64);
    const [entering] = await stickers();
    expect(entering.alpha).toBeGreaterThan(0);
    expect(entering.alpha).toBeLessThan(1);
    expect((await avatarState(0)).alpha).toBe(0);
    await page.clock.runFor(96);
    const [held] = await stickers();
    expect(held.alpha).toBe(1);
    const avatar = await page
      .locator('.applicationCanvas')
      .evaluate((canvas: any) =>
        canvas.skadiControls().find((c: any) => c.name === 'hud-avatar-0')
      );
    expect(Math.abs(held.bounds.width - avatar.bounds.width * 1.3)).toBeLessThan(2);
    expect(Math.abs(held.bounds.height - avatar.bounds.height * 1.3)).toBeLessThan(2);
    expect(
      Math.abs(held.bounds.x + held.bounds.width / 2 - avatar.bounds.x - avatar.bounds.width / 2)
    ).toBeLessThan(2);
    expect(
      Math.abs(held.bounds.y + held.bounds.height / 2 - avatar.bounds.y - avatar.bounds.height / 2)
    ).toBeLessThan(2);
    expect(await avatarVisible(0)).toBe(false);
    expect(await avatarVisible(1)).toBe(true);
    if (reduced) expect(held.bounds.width).toBe(entering.bounds.width);
    else expect(held.bounds.width).toBeGreaterThan(entering.bounds.width);
    const uploads = await page.evaluate(() => (window as any).__hudUploads);
    await page.clock.runFor(800);
    expect(await page.evaluate(() => (window as any).__hudUploads)).toBe(uploads);
    await send(1);
    await advanceSkadiTime(page, 960);
    const fading = await stickers();
    expect(fading).toHaveLength(2);
    expect(fading[0].alpha).toBeGreaterThan(0);
    expect(fading[0].alpha).toBeLessThan(1);
    expect(fading[1].alpha).toBe(1);
    expect(await avatarVisible(0)).toBe(false);
    expect(await avatarVisible(1)).toBe(false);
    await page.clock.runFor(96);
    expect(await stickers()).toHaveLength(1);
    expect(await avatarVisible(0)).toBe(true);
    expect((await avatarState(0)).alpha).toBeGreaterThan(0);
    expect((await avatarState(0)).alpha).toBeLessThan(1);
    expect(await avatarVisible(1)).toBe(false);
    await advanceSkadiTime(page, 1200);
    expect(await stickers()).toHaveLength(0);
    expect(await avatarVisible(1)).toBe(true);
    await send(2);
    await page.clock.runFor(224);
    expect(await stickers()).toHaveLength(1);
    expect(await avatarVisible(2)).toBe(false);
    // Clearing reactions at a round boundary releases their layers immediately.
    await page.evaluate(async (path) => {
      const { currentScene } = await import(path);
      const scene = currentScene();
      const state = scene.state();
      state.stickers = [];
      scene.client.update(JSON.stringify(state), performance.now());
    }, sceneModule);
    await page.clock.runFor(32);
    expect(await stickers()).toHaveLength(0);
    expect(await avatarVisible(2)).toBe(true);
    await send(3);
    await page.clock.runFor(224);
    expect(await avatarVisible(3)).toBe(false);
    await advanceSkadiTime(page, 2300);
    expect(await avatarVisible(3)).toBe(true);
    await send(0, '-first');
    await page.clock.runFor(224);
    expect((await avatarState(0)).alpha).toBe(0);
    await send(0, '-replacement');
    await page.clock.runFor(32);
    expect((await avatarState(0)).alpha).toBe(0);
    const [replacement] = await stickers();
    expect(replacement.alpha).toBeGreaterThan(0);
    expect(replacement.alpha).toBeLessThan(1);
  });

test('SK-17: the reaction picker shows cooldown feedback and re-enables after playback', async ({
  page,
}) => {
  await page.clock.install();
  await page.goto(
    new URL('/screen-preview?embedded=1&screen=game-stickers', process.env.SKADI_URL).href
  );
  await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
  const stickerDurationMs = await page.evaluate(async () => {
    const path = '/@fs/var/www/html/Common/stickers.ts';
    return (await import(path)).stickerDurationMs as number;
  });
  const available = async () =>
    (await canvasUi(page).all()).filter(
      (c) => c.role === 'button' && c.label.startsWith('Send sticker:') && c.visible
    );
  await expect.poll(async () => (await available()).some((c) => c.enabled)).toBe(true);
  await pauseSkadiTime(page);
  const sticker = (await available()).find((c) => c.enabled)!;
  await canvasUi(page).getByRole('button', { name: sticker.label, exact: true }).click();
  await page.evaluate(() => window.__skadiUi.frame());
  const toggle = canvasUi(page).getByRole('button', { name: 'Stickers', exact: true });
  await expect.poll(() => toggle.getAttribute('aria-expanded')).toBe('false');
  await toggle.click();
  await page.clock.runFor(224);
  await expect
    .poll(
      async () => (await available()).length > 0 && (await available()).every((c) => !c.enabled)
    )
    .toBe(true);
  await advanceSkadiTime(page, stickerDurationMs);
  await expect
    .poll(async () => (await available()).some((c) => c.enabled), { timeout: 5000 })
    .toBe(true);
});
