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
import { canvasUi } from './utils/skadi-canvas';

test('development declaration preview pins all four popups and selects each portrait without a game connection', async ({
  page,
}) => {
  test.setTimeout(90_000);
  const app = await page.request.get(process.env.SKADI_URL!);
  test.skip(!(await app.text()).includes('/@vite/client'), 'The preview is development-only');
  const errors: string[] = [];
  const gameplay: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('websocket', (socket) => {
    if (new URL(socket.url()).pathname.startsWith('/socket.io')) gameplay.push(socket.url());
  });
  page.on('request', (request) => {
    if (request.method() === 'POST') gameplay.push(request.url());
  });
  await page.goto(new URL('/declaration-preview', process.env.SKADI_URL).href);
  type Announcement = {
    actor: string;
    character: string;
    alpha: number;
    border: { left: number; right: number; top: number; bottom: number };
  };
  const announcements = () =>
    page.evaluate(
      () =>
        (
          window as unknown as {
            __skadiDeclarationPreview?: { announcements(): Announcement[] };
          }
        ).__skadiDeclarationPreview?.announcements() ?? []
    );
  await expect(
    page.getByText('Declaration preview · development only · game logic and table input disabled')
  ).toBeVisible();
  await expect.poll(async () => (await announcements()).length).toBe(4);
  expect((await announcements()).every((popup) => popup.alpha === 1)).toBe(true);
  const left = (await announcements()).find((popup) => popup.actor === 'kamicha')!.border;
  const right = (await announcements()).find((popup) => popup.actor === 'shimocha')!.border;
  expect(left.left).toBeCloseTo(1280 * 0.05);
  expect(1280 - right.right).toBeCloseTo(1280 * 0.05);
  expect(left.top).toBeCloseTo(right.top);
  expect(left.bottom).toBeCloseTo(right.bottom);
  const avatarBlocks = async () =>
    (await canvasUi(page).all()).filter((control) => /^hud-player-\d$/.test(control.name));
  await expect
    .poll(async () => (await avatarBlocks()).every((control) => !control.visible))
    .toBe(true);
  await page.getByLabel('Show Left player', { exact: true }).uncheck();
  await page.getByLabel('Show Right player', { exact: true }).uncheck();
  await expect.poll(async () => (await announcements()).length).toBe(2);
  // Cut-in state changes before the next canvas frame restores the avatar controls.
  await expect
    .poll(async () =>
      (await avatarBlocks())
        .filter((control) => control.visible)
        .map((c) => c.name)
        .sort()
    )
    .toEqual(['hud-player-1', 'hud-player-3']);
  const avatars = await page
    .locator('canvas.applicationCanvas')
    .evaluate((canvas: HTMLCanvasElement) => {
      type Bounds = { x: number; y: number; width: number; height: number };
      const controls = (
        canvas as HTMLCanvasElement & { skadiControls(): Array<{ name: string; bounds: Bounds }> }
      ).skadiControls();
      const leftBlock = controls.find((control) => control.name === 'hud-player-3')!.bounds;
      const rightBlock = controls.find((control) => control.name === 'hud-player-1')!.bounds;
      const viewport = canvas.getBoundingClientRect();
      return {
        left: leftBlock,
        right: rightBlock,
        x: viewport.x,
        width: viewport.width,
        height: viewport.height,
      };
    });
  // The native table staggers the side avatars by 32 logical pixels.
  expect((avatars.right.y - avatars.left.y) / avatars.height).toBeCloseTo(32 / 768, 2);
  expect((avatars.left.x - avatars.x) / avatars.width).toBeCloseTo(32 / 1280);
  // Native positions and widths round independently at fractional canvas sizes.
  expect(
    Math.abs(
      avatars.left.x -
        avatars.x -
        (avatars.x + avatars.width - avatars.right.x - avatars.right.width)
    )
  ).toBeLessThanOrEqual(2.01);
  await page.getByLabel('Show Left player', { exact: true }).check();
  await page.getByLabel('Show Right player', { exact: true }).check();
  await expect.poll(async () => (await announcements()).length).toBe(4);
  const seats = ['You (bottom)', 'Right player', 'Opposite player', 'Left player'];
  const actors = ['self', 'shimocha', 'toimen', 'kamicha'];
  const selected = ['female6_bond', 'male4', 'female14', 'male4_bond'];
  for (const [side, title] of seats.entries()) {
    const picker = page.getByLabel(`${title} portrait`, { exact: true });
    await expect(picker.locator('option')).toHaveCount(37);
    await picker.selectOption(selected[side]);
    expect(
      await page.evaluate(
        (actor) => JSON.parse(localStorage.getItem('skadi.declarationPreview.portraits')!)[actor],
        actors[side]
      )
    ).toBe(selected[side]);
    await expect
      .poll(
        async () => (await announcements()).find((popup) => popup.actor === actors[side])?.character
      )
      .toBe(selected[side]);
  }
  await page.getByLabel('Right player declaration', { exact: true }).selectOption('kan');
  await page.getByLabel('Show Left player', { exact: true }).uncheck();
  await expect.poll(async () => (await announcements()).length).toBe(3);
  await page.getByLabel('Show Left player', { exact: true }).check();
  await expect.poll(async () => (await announcements()).length).toBe(4);
  const tableState = () =>
    page.evaluate(
      () =>
        (
          window as unknown as {
            __skadiDeclarationPreview: { state(): { currentRound: unknown } };
          }
        ).__skadiDeclarationPreview.state().currentRound
    );
  const before = await tableState();
  const canvas = await page.locator('canvas.applicationCanvas').boundingBox();
  await page.mouse.click(canvas!.x + canvas!.width / 2, canvas!.y + canvas!.height * 0.9);
  expect(await tableState()).toEqual(before);
  await page.reload();
  await expect(page.getByText('Ready', { exact: true })).toHaveCount(4);
  for (const [side, title] of seats.entries()) {
    await expect(page.getByLabel(`${title} portrait`, { exact: true })).toHaveValue(selected[side]);
    await expect
      .poll(
        async () => (await announcements()).find((popup) => popup.actor === actors[side])?.character
      )
      .toBe(selected[side]);
  }
  const restoredAvatars = await page.evaluate(
    () =>
      (
        window as unknown as {
          __skadiDeclarationPreview: {
            state(): { playersDataCache: Record<string, { characterId: string }> };
          };
        }
      ).__skadiDeclarationPreview.state().playersDataCache
  );
  expect([1, 2, 3, 4].map((player) => restoredAvatars[player].characterId)).toEqual(selected);
  await expect
    .poll(async () => (await avatarBlocks()).every((control) => !control.visible))
    .toBe(true);
  await page.clock.install();
  await page.clock.fastForward(10_000);
  expect((await announcements()).every((popup) => popup.alpha === 1)).toBe(true);
  await expect(page.getByText('Ready', { exact: true })).toHaveCount(4);
  expect((await avatarBlocks()).every((control) => !control.visible)).toBe(true);
  await page.screenshot({ path: test.info().outputPath('four-declaration-preview.png') });
  expect(gameplay).toEqual([]);
  expect(errors).toEqual([]);
});

test('declaration preview keeps valid saved portraits and remains usable when saving is blocked', async ({
  page,
}) => {
  test.setTimeout(90_000);
  const app = await page.request.get(process.env.SKADI_URL!);
  test.skip(!(await app.text()).includes('/@vite/client'), 'The preview is development-only');
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.addInitScript(() => {
    const key = 'skadi.declarationPreview.portraits';
    localStorage.setItem(
      key,
      JSON.stringify({
        self: 'female6_bond',
        shimocha: 'removed-character',
        toimen: null,
        kamicha: 'charbot',
      })
    );
    const setItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (name, value) {
      if (name === key) throw new DOMException('Storage is full', 'QuotaExceededError');
      setItem.call(this, name, value);
    };
  });
  await page.goto(new URL('/declaration-preview', process.env.SKADI_URL).href);
  await expect(page.getByText('Ready', { exact: true })).toHaveCount(4);
  for (const [title, character] of [
    ['You (bottom)', 'female6_bond'],
    ['Right player', 'female7'],
    ['Opposite player', 'female14_bond'],
    ['Left player', 'charbot'],
  ]) {
    await expect(page.getByLabel(`${title} portrait`, { exact: true })).toHaveValue(character);
  }
  await page.getByLabel('Right player portrait', { exact: true }).selectOption('female10_bond');
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          (
            window as unknown as {
              __skadiDeclarationPreview: {
                announcements(): Array<{ actor: string; character: string }>;
              };
            }
          ).__skadiDeclarationPreview
            .announcements()
            .find((popup) => popup.actor === 'shimocha')?.character
      )
    )
    .toBe('female10_bond');
  expect(errors).toEqual([]);
});

test('table avatars follow the cut-in direction for each seat and outfit', async ({ page }) => {
  test.setTimeout(90_000);
  const app = await page.request.get(process.env.SKADI_URL!);
  test.skip(!(await app.text()).includes('/@vite/client'), 'The preview is development-only');

  type AvatarWindow = typeof window & { avatarFaces: Record<number, string> };
  await page.addInitScript(() => {
    // The same bitmap can face different ways in two cached player groups.
    const faces: Record<number, string> = {};
    Object.assign(window, { avatarFaces: faces });
    const draw = CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage = function (
      this: CanvasRenderingContext2D,
      ...args: any[]
    ) {
      const [image, x, , width] = args;
      const outfit = image.src?.match(/\/(female7(?:_bond)?)Avatar\.avif/)?.[1];
      if (outfit && args.length === 5 && width < this.canvas.width / 4) {
        const transform = this.getTransform();
        const center = transform.transformPoint({ x: x + width / 2 }).x;
        faces[Math.round(center)] = transform.a < 0 ? `-${outfit}` : outfit;
      }
      return Reflect.apply(draw, this, args);
    } as typeof draw;
  });
  await page.goto(new URL('/declaration-preview', process.env.SKADI_URL).href);
  await expect(page.getByText('Ready', { exact: true })).toHaveCount(4);
  // Reading by screen X gives left, bottom, opposite, right.
  const faces = () => page.evaluate(() => Object.values((window as AvatarWindow).avatarFaces));
  const select = async (outfit: string) => {
    for (const seat of ['You (bottom)', 'Right player', 'Opposite player', 'Left player']) {
      await page.getByLabel(`${seat} portrait`, { exact: true }).selectOption(outfit);
    }
  };
  await select('female7');
  await expect.poll(faces).toEqual(['female7', '-female7', '-female7', '-female7']);
  await select('female7_bond');
  await expect
    .poll(faces)
    .toEqual(['-female7_bond', 'female7_bond', 'female7_bond', 'female7_bond']);

  // A setting change alone must invalidate the affected cached face.
  await page.evaluate(async () => {
    const path = performance
      .getEntriesByType('resource')
      .find((entry) =>
        new URL(entry.name).pathname.endsWith('/characters/declarationSettings.ts')
      )!.name;
    const { declarationSettings } = await import(path);
    declarationSettings.female7_bond.left.mirrored = false;
  });
  await page.getByLabel('Show Left player', { exact: true }).uncheck();
  await expect.poll(faces).toEqual(Array(4).fill('female7_bond'));
});

test('declaration settings adjust only the selected portrait and side, including title and mirroring', async ({
  page,
}) => {
  test.setTimeout(90_000);
  const app = await page.request.get(process.env.SKADI_URL!);
  test.skip(!(await app.text()).includes('/@vite/client'), 'The preview is development-only');
  const inspection = await page.request.get(
    new URL('/app/testing/clickRippleInspection.ts', process.env.SKADI_URL).href
  );
  const engineModule = (await inspection.text()).match(/from ["']([^"']+)["']/)![1];
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(new URL('/declaration-preview', process.env.SKADI_URL).href);
  await expect(page.getByText('Ready', { exact: true })).toHaveCount(4);
  const left = page.getByLabel('Left player portrait', { exact: true });
  await left.selectOption('female7');
  const painted = () =>
    page.evaluate(async (path) => {
      const { EngineStore } = await import(path);
      type Control = {
        leftInPixels: number;
        topInPixels: number;
        widthInPixels: number;
        heightInPixels: number;
        scaleX: number;
      };
      type Texture = {
        idealRatio: number;
        metadata?: {
          skadiCharacter?: string;
          skadiCutInActor?: string;
          skadiTitlePosition: { x: number; y: number };
        };
        getControlByName(name: string): Control;
        getContext(): CanvasRenderingContext2D;
        getSize(): { width: number; height: number };
      };
      type Layer = { isEnabled: boolean; color: { a: number }; texture?: Texture };
      const layers: Layer[] = EngineStore.Instances.flatMap(
        (engine: { scenes: Array<{ layers: Layer[] }> }) =>
          engine.scenes.flatMap((scene) => scene.layers)
      );
      return Object.fromEntries(
        ['kamicha', 'shimocha'].map((actor) => {
          const texture = layers.find(
            (layer) =>
              layer.isEnabled &&
              layer.color.a > 0 &&
              layer.texture?.metadata?.skadiCutInActor === actor
          )!.texture!;
          const image = texture.getControlByName(`hud-character-${actor}`);
          const window = texture.getControlByName(`hud-character-window-${actor}`);
          const title = texture.metadata!.skadiTitlePosition;
          const ratio = texture.idealRatio;
          const root = texture.getControlByName(`hud-announcement-${actor}`);
          // Above the cutout there is no title or opaque backdrop. Require actual
          // portrait pixels here, not just a correctly configured but hidden image.
          const pixels = texture
            .getContext()
            .getImageData(0, 0, texture.getSize().width, Math.floor(root.topInPixels)).data;
          let portraitPixels = 0;
          for (let i = 3; i < pixels.length; i += 4) {
            if (pixels[i] > 128) portraitPixels++;
          }
          return [
            actor,
            {
              character: texture.metadata?.skadiCharacter,
              x: image.leftInPixels / ratio,
              y: (image.topInPixels + window.topInPixels) / ratio,
              width: image.widthInPixels / ratio,
              height: image.heightInPixels / ratio,
              mirror: image.scaleX,
              titleX: title.x,
              titleY: title.y,
              titleScale: 1,
              portraitPixels,
            },
          ];
        })
      );
    }, engineModule);
  await expect.poll(async () => (await painted()).kamicha.character).toBe('female7');
  const before = await painted();
  await left.selectOption('female7_bond');
  await expect.poll(async () => (await painted()).kamicha.character).toBe('female7_bond');
  const beforeBond = (await painted()).kamicha;
  await left.selectOption('female7');
  await expect.poll(async () => (await painted()).kamicha.character).toBe('female7');
  await page.evaluate(async (mirrored) => {
    // Use the renderer's exact module URL, including Vite's current HMR timestamp.
    const path = performance
      .getEntriesByType('resource')
      .find((entry) =>
        new URL(entry.name).pathname.endsWith('/characters/declarationSettings.ts')
      )!.name;
    const { declarationSettings } = await import(path);
    const previous = declarationSettings.female7.left;
    declarationSettings.female7.left = {
      scale: previous.scale * 1.25,
      offsetX: previous.offsetX + 70,
      offsetY: -60,
      titleOffsetX: 210,
      titleOffsetY: 140,
      mirrored,
    };
  }, before.kamicha.mirror === 1);
  // The bond portrait retains its own settings, even after editing the base outfit.
  await left.selectOption('female7_bond');
  await expect.poll(async () => (await painted()).kamicha.character).toBe('female7_bond');
  const bond = (await painted()).kamicha;
  expect(bond.height).toBeCloseTo(beforeBond.height, 0);
  expect(bond.x).toBeCloseTo(beforeBond.x, 0);
  expect(bond.y).toBeCloseTo(beforeBond.y, 0);
  expect(bond.mirror).toBe(beforeBond.mirror);
  expect(bond.titleX).toBe(beforeBond.titleX);
  expect(bond.titleY).toBe(beforeBond.titleY);
  await left.selectOption('female7');
  await expect.poll(async () => (await painted()).kamicha.character).toBe('female7');
  // The new layer can become active before its cached texture's first paint.
  await expect.poll(async () => (await painted()).kamicha.portraitPixels).toBeGreaterThan(100);
  const after = await painted();
  expect(after.kamicha.width).toBeCloseTo(before.kamicha.width * 1.25, 0);
  expect(after.kamicha.height).toBeCloseTo(before.kamicha.height * 1.25, 0);
  expect(after.kamicha.x - before.kamicha.x).toBeCloseTo(70, 0);
  expect(after.kamicha.y).toBeCloseTo(-60, 0);
  expect(after.kamicha.mirror).toBe(-before.kamicha.mirror);
  expect(after.kamicha.titleX).toBeCloseTo(210, 0);
  expect(after.kamicha.titleY).toBeCloseTo(140, 0);
  expect(after.kamicha.titleScale).toBe(1);
  expect(after.shimocha).toEqual(before.shimocha);
  await page.screenshot({ path: test.info().outputPath('custom-declaration-settings.png') });
  expect(errors).toEqual([]);
});
