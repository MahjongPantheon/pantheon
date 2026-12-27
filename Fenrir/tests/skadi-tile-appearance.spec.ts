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
import { expect as pwExpect } from '@playwright/test';
import { canvasUi, expect } from './utils/skadi-canvas';

type NativeCanvas = HTMLCanvasElement & {
  skadiState(): any;
  skadiApply(state: any): void;
  skadiScene(): any;
};

for (const width of [1280, 640]) {
  test(`tile appearance preview updates and preferences persist at ${width}px`, async ({
    page,
  }, info) => {
    await page.setViewportSize({ width, height: width === 1280 ? 768 : 480 });
    await page.goto(new URL('/screen-preview?embedded=1&screen=home', process.env.SKADI_URL).href);
    await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
    const ui = canvasUi(page);
    await ui.getByRole('button', { name: 'Settings', exact: true }).click();
    const preview = ui.getByRole('img', { name: 'Tile preview', exact: true });
    await expect(preview).toBeVisible();
    const artwork = ui.getByRole('group', { name: 'Tile artwork', exact: true });
    const previewBounds = await preview.boundingBox();
    const artworkBounds = await artwork.boundingBox();
    const choices = await artwork.getByRole('radio').all();
    for (const { bounds } of choices) {
      pwExpect(bounds.x + bounds.width).toBeLessThan(previewBounds.x);
    }
    pwExpect(previewBounds.y).toBeGreaterThanOrEqual(choices[0].bounds.y);
    pwExpect(previewBounds.y + previewBounds.height).toBeLessThanOrEqual(
      artworkBounds.y + artworkBounds.height
    );
    pwExpect(previewBounds.x + previewBounds.width).toBeLessThanOrEqual(
      artworkBounds.x + artworkBounds.width
    );
    const key = () =>
      page.evaluate(
        () =>
          (window as any).__skadiUi.controls().find((c: any) => c.name === 'tile-settings-preview')
            ?.metadata?.key
      );
    await pwExpect.poll(key).toBe('original:rounded:true');
    pwExpect(
      await page.evaluate(
        () =>
          (window as any).__skadiUi.controls().find((c: any) => c.name === 'tile-settings-preview')
            .metadata
      )
    ).toMatchObject({ tileId: 72, tileCount: 1, renderer: 'table' });
    const capture = async () => page.screenshot({ clip: await preview.boundingBox() });
    let pixels = await capture();
    for (const [label, style] of [
      ['Warl0ckNet', 'warlock'],
      ['FluffyStuff', 'aligned'],
    ]) {
      await ui.getByRole('radio', { name: label, exact: true }).click();
      await pwExpect.poll(key).toBe(`${style}:rounded:true`);
      const next = await capture();
      pwExpect(next.equals(pixels)).toBe(false);
      pixels = next;
    }
    await ui.getByRole('radio', { name: 'Sharp', exact: true }).click();
    await pwExpect.poll(key).toBe('aligned:sharp:true');
    const sharp = await capture();
    pwExpect(sharp.equals(pixels)).toBe(false);
    await ui
      .getByRole('group', { name: 'Sloppy discard', exact: true })
      .getByRole('radio', { name: 'Off', exact: true })
      .click();
    await pwExpect.poll(key).toBe('aligned:sharp:false');
    pwExpect((await capture()).equals(sharp)).toBe(false);
    await page.screenshot({ path: info.outputPath('tile-settings.png') });
    await page.reload();
    await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
    await ui.getByRole('button', { name: 'Settings', exact: true }).click();
    for (const label of ['FluffyStuff', 'Sharp', 'Off'])
      await expect(ui.getByRole('radio', { name: label, exact: true })).toHaveAttribute(
        'aria-checked',
        'true'
      );
    await pwExpect.poll(key).toBe('aligned:sharp:false');
  });
}

test('model switches preserve all poses and tidy discards update every seat', async ({ page }) => {
  await page.goto(new URL('/__scene-tests__?audio', process.env.SKADI_URL).href);
  await page.waitForFunction(() => !!(window as any).__skadiSceneTest);
  await page.evaluate(() => (window as any).__skadiSceneTest.whenIdle());
  await page.evaluate(() => (window as any).__skadiSceneTest.load('after-discard'));
  const inspect = () =>
    page.evaluate(() =>
      (document.querySelector('.applicationCanvas') as NativeCanvas).skadiScene()
    );
  const before = await inspect();
  pwExpect(before.tileModel).toBe('rounded');
  const ui = canvasUi(page);
  await ui.getByRole('button', { name: 'Settings', exact: true }).click();
  await ui.getByRole('radio', { name: 'Sharp', exact: true }).click();
  await pwExpect.poll(async () => (await inspect()).tileModel).toBe('sharp');
  pwExpect((await inspect()).tiles.map((t: any) => [t.key, t.worldMatrix])).toEqual(
    before.tiles.map((t: any) => [t.key, t.worldMatrix])
  );
  await ui.getByRole('radio', { name: 'Off', exact: true }).click();
  await pwExpect.poll(async () => (await inspect()).sloppyDiscard).toBe(false);
  await page.evaluate(() => (window as any).__skadiSceneTest.whenIdle());
  const after = await inspect();
  const rivers = after.tiles.filter((t: any) => t.zone === 'discard');
  pwExpect(rivers).toHaveLength(4);
  pwExpect(
    before.tiles.some((tile: any) => tile.zone === 'discard' && Math.abs(tile.rotation[1]) >= 0.019)
  ).toBe(true);
  for (const tile of rivers) {
    pwExpect(Math.abs(tile.rotation[1])).toBeCloseTo(0, 5);
    pwExpect(tile.worldPosition[1]).toBeCloseTo(
      before.tiles.find((t: any) => t.key === tile.key).worldPosition[1],
      5
    );
  }
  pwExpect(
    after.tiles.filter((t: any) => t.zone !== 'discard').map((t: any) => t.worldMatrix)
  ).toEqual(before.tiles.filter((t: any) => t.zone !== 'discard').map((t: any) => t.worldMatrix));
  await ui.getByRole('radio', { name: 'Rounded', exact: true }).click();
  await pwExpect.poll(async () => (await inspect()).tileModel).toBe('rounded');
});

for (const screen of ['watch-table', 'replay-table']) {
  test(`${screen} applies model and discard settings in Zen`, async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('skadi.zenMode', 'true'));
    await page.goto(
      new URL(`/screen-preview?embedded=1&screen=${screen}`, process.env.SKADI_URL).href
    );
    await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
    const ui = canvasUi(page);
    await ui.getByRole('button', { name: 'Settings', exact: true }).click();
    await ui.getByRole('radio', { name: 'Sharp', exact: true }).click();
    await ui.getByRole('radio', { name: 'Off', exact: true }).click();
    await pwExpect
      .poll(() =>
        page.evaluate(() => {
          const scene = (document.querySelector('.applicationCanvas') as NativeCanvas).skadiScene();
          return [scene.tileModel, scene.sloppyDiscard];
        })
      )
      .toEqual(['sharp', false]);
  });
}
