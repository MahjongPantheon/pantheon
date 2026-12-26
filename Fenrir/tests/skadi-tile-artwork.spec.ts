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
import { expect } from '@playwright/test';

type NativeCanvas = HTMLCanvasElement & {
  skadiScene(): any;
  skadiStatus(): { loading: boolean };
};

test('tile values use one atlas with all 34 original cells', async ({ page, request }) => {
  const url = new URL('/__scene-tests__', process.env.SKADI_URL).href;
  test.skip(
    !(await (await request.get(url)).text()).includes('/@vite/client'),
    'Development inspection required'
  );
  const images: string[] = [];
  page.on('request', (entry) => {
    if (entry.resourceType() === 'image') images.push(new URL(entry.url()).pathname);
  });
  await page.goto(url);
  await page.waitForFunction(() => !!(window as any).__skadiSceneTest);
  await page.evaluate(() => (window as any).__skadiSceneTest.whenIdle());
  expect(images.filter((path) => path.includes('/tiles/tile-values-'))).toEqual([
    '/assets/tiles/tile-values-original.png',
  ]);
  expect(
    images.some((path) =>
      /\/(MAN_\d|PIN_\d|SOU_\d|TON|NAN|SHA|PEI|HAKU|HATSU|CHUN)\.avif$/.test(path)
    )
  ).toBe(false);
  const scene = await page.evaluate(() => (window as any).__skadiSceneTest.inspect());
  expect(scene.tileArtwork).toBe('original');
  expect(new URL(scene.tileAtlas).pathname).toBe('/assets/tiles/tile-values-original.png');
  const atlas = await (await request.get(scene.tileAtlas)).body();
  expect([atlas.readUInt32BE(16), atlas.readUInt32BE(20)]).toEqual([1856, 1660]);
});

for (const [style, label] of [
  ['aligned', 'FluffyStuff'],
  ['warlock', 'Warl0ckNet'],
]) {
  test(`${label} switches in settings without moving tiles, keeps the old atlas while loading and persists`, async ({
    page,
  }, info) => {
    const { canvasUi, expect: canvasExpect } = await import('./utils/skadi-canvas');
    await page.setViewportSize({ width: 1280, height: 768 });
    await page.goto(new URL('/__scene-tests__?audio', process.env.SKADI_URL).href);
    await page.waitForFunction(() => !!(window as any).__skadiSceneTest);
    await page.evaluate(() => (window as any).__skadiSceneTest.whenIdle());
    const inspect = () =>
      page.evaluate(() =>
        (document.querySelector('.applicationCanvas') as NativeCanvas).skadiScene()
      );
    const poses = (scene: any) => scene.tiles.map((tile: any) => [tile.key, tile.worldMatrix]);
    const original = await inspect();
    const ui = canvasUi(page);
    await ui.getByRole('button', { name: 'Settings', exact: true }).click();
    const artwork = ui.getByRole('group', { name: 'Tile artwork', exact: true });
    await canvasExpect(
      artwork.getByRole('radio', { name: 'Warl0ckNet S', exact: true })
    ).toHaveAttribute('aria-checked', 'true');
    let release!: () => void,
      requested = false;
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route(`**/assets/tiles/tile-values-${style}.png`, async (route) => {
      requested = true;
      await held;
      await route.continue();
    });
    try {
      await artwork.getByRole('radio', { name: label, exact: true }).click();
      await expect
        .poll(() => page.evaluate(() => localStorage.getItem('skadi.tileArtwork')))
        .toBe(style);
      await expect.poll(() => requested).toBe(true);
      expect((await inspect()).tileArtwork).toBe('original');
      expect(
        await page.evaluate(
          () => (document.querySelector('.applicationCanvas') as NativeCanvas).skadiStatus().loading
        )
      ).toBe(false);
    } finally {
      release();
    }
    await expect.poll(async () => (await inspect()).tileArtwork).toBe(style);
    expect(poses(await inspect())).toEqual(poses(original));
    expect((await inspect()).actions).toEqual(original.actions);
    await ui.getByRole('button', { name: 'Close settings', exact: true }).click();
    await page.screenshot({ path: info.outputPath(`${style}.png`) });
    await page.reload();
    await page.waitForFunction(() => !!(window as any).__skadiSceneTest);
    await page.evaluate(() => (window as any).__skadiSceneTest.whenIdle());
    await expect.poll(async () => (await inspect()).tileArtwork).toBe(style);
    await ui.getByRole('button', { name: 'Settings', exact: true }).click();
    await artwork.getByRole('radio', { name: 'Warl0ckNet S', exact: true }).click();
    await expect.poll(async () => (await inspect()).tileArtwork).toBe('original');
  });
}

for (const [style, label] of [
  ['aligned', 'FluffyStuff'],
  ['warlock', 'Warl0ckNet'],
]) {
  for (const screen of ['home', 'watch-table', 'replay-table']) {
    test(`${style} in ${screen} retains the artwork choice in Zen mode`, async ({ page }) => {
      const { canvasUi, expect: canvasExpect } = await import('./utils/skadi-canvas');
      await page.addInitScript((value) => {
        localStorage.setItem('skadi.zenMode', 'true');
        if (!localStorage.getItem('skadi.tileArtwork'))
          localStorage.setItem('skadi.tileArtwork', value);
      }, style);
      await page.goto(
        new URL(`/screen-preview?embedded=1&screen=${screen}`, process.env.SKADI_URL).href
      );
      await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
      const ui = canvasUi(page);
      await ui.getByRole('button', { name: 'Settings', exact: true }).click();
      const group = ui.getByRole('group', { name: 'Tile artwork', exact: true });
      await canvasExpect(group.getByRole('radio', { name: label, exact: true })).toHaveAttribute(
        'aria-checked',
        'true'
      );
      if (screen !== 'home')
        await expect
          .poll(() =>
            page.evaluate(
              () =>
                (document.querySelector('.applicationCanvas') as NativeCanvas).skadiScene()
                  .tileArtwork
            )
          )
          .toBe(style);
      await group.getByRole('radio', { name: 'Warl0ckNet S', exact: true }).click();
      await expect
        .poll(() => page.evaluate(() => localStorage.getItem('skadi.tileArtwork')))
        .toBe('original');
      await page.reload();
      await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
      await ui.getByRole('button', { name: 'Settings', exact: true }).click();
      await canvasExpect(
        group.getByRole('radio', { name: 'Warl0ckNet S', exact: true })
      ).toHaveAttribute('aria-checked', 'true');
    });
  }
}

for (const style of ['aligned', 'warlock']) {
  test(`${style} keeps red fives tinted in result hands and concealed kans`, async ({ page }) => {
    await page.addInitScript((value) => localStorage.setItem('skadi.tileArtwork', value), style);
    await page.goto(new URL('/__scene-tests__', process.env.SKADI_URL).href);
    await page.waitForFunction(() => !!(window as any).__skadiSceneTest);
    await page.evaluate(() => (window as any).__skadiSceneTest.whenIdle());
    await page.clock.install();
    await page.clock.pauseAt(new Date(Date.now() + 1000));
    await page.evaluate(() => {
      (window as any).__skadiSceneTest.previewRoundResult(
        'ron',
        false,
        { hand: [8, 12, 19, 17, 20, 24, 44, 48, 112, 113], winningTile: 55 },
        [{ type: 'ankan', tileIds: [88, 89, 90, 91] }],
        false,
        { dora: [100, 104], ura: [101, 105] }
      );
    });
    await page.clock.runFor(6000);
    const colors = await page.evaluate(() => (window as any).__skadiSceneTest.resultTileColors());
    for (const id of [19, 55, 91]) {
      const face = colors.find((tile: any) => tile.id === id);
      expect(face.ink).toBeGreaterThan(1000);
      expect(face.red).toBeGreaterThan(0.99);
      expect(face.tint).toBeGreaterThan(0.99);
      expect(face.white).toBe(face.sourceWhite);
      if (style === 'aligned' && id !== 19) expect(face.sourceWhite).toBeGreaterThan(1000);
    }
    expect(colors.find((tile: any) => tile.id === 17).red).toBeLessThan(0.95);
  });
}
