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

test.use({ hasTouch: true });

test('character selection has one photo column and a vertical description with a bottom action', async ({
  page,
}, info) => {
  test.setTimeout(60_000);
  await page.goto(
    new URL('/screen-preview?embedded=1&screen=characters', process.env.SKADI_URL).href
  );
  await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
  const ui = canvasUi(page);
  const control = async (name: string) => (await ui.all()).find((item) => item.name === name)!;
  for (const viewport of [
    { width: 1280, height: 800 },
    { width: 844, height: 390 },
  ]) {
    await page.setViewportSize(viewport);
    await page.evaluate(
      () =>
        new Promise<void>((resolve) => {
          requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
        })
    );
    const list = (await control('character-list')).bounds;
    const description = (await control('character-description')).bounds;
    const heading = (await control('character-name')).bounds;
    const story = (await control('character-history')).bounds;
    const outfit = (await control('character-outfit')).bounds;
    const photos = (await ui.all()).filter((item) => /^view-(female|male)\d+$/.test(item.name));
    expect(photos.length).toBeGreaterThan(4);
    for (let index = 0; index < photos.length; index++) {
      expect(photos[index].bounds.x).toBeCloseTo(photos[0].bounds.x, 0);
      if (index)
        expect(photos[index].bounds.y).toBeGreaterThan(
          photos[index - 1].bounds.y + photos[index - 1].bounds.height
        );
    }
    expect(description.x).toBeGreaterThan(list.x + list.width);
    expect(heading.y).toBeLessThan(story.y);
    expect(outfit.y).toBeGreaterThan(story.y + story.height);
    expect(outfit.x).toBeCloseTo(heading.x, 0);
    expect(outfit.y + outfit.height).toBeLessThan(description.y + description.height);
    const selected = (await ui.all()).find(
      (item) => item.name.startsWith('select-') && item.pressed
    )!.name;
    const browse = photos[viewport.width === 1280 ? 1 : 0];
    await page.mouse.click(
      browse.bounds.x + browse.bounds.width / 2,
      browse.bounds.y + browse.bounds.height / 2
    );
    expect(
      (await ui.all()).find((item) => item.name.startsWith('select-') && item.pressed)!.name
    ).toBe(selected);
    await expect
      .poll(() =>
        page
          .locator('.applicationCanvas')
          .evaluate(
            (canvas: any, id) =>
              canvas
                .skadiControls()
                .some(
                  (item: any) =>
                    item.name === 'menu-portrait' &&
                    item.metadata?.characterId === id &&
                    item.alpha === 1
                ),
            browse.name.replace('view-', '')
          )
      )
      .toBe(true);
    await page.screenshot({ path: info.outputPath(`character-selection-${viewport.width}.png`) });
  }
});

test('long character stories scroll independently and keep the outfit action visible', async ({
  page,
  context,
}) => {
  test.setTimeout(60_000);
  await page.goto(
    new URL('/screen-preview?embedded=1&screen=characters', process.env.SKADI_URL).href
  );
  await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
  await page.evaluate(async () => {
    const path = '/app/testing/sceneInspection.ts';
    const { currentScene } = await import(path);
    const scene = currentScene();
    const state = scene.state();
    state.collection.ownedCharacterIds = [
      state.viewed,
      state.collection.characters.find((item: any) => item.id !== state.viewed).id,
    ];
    state.collection.characters.find((item: any) => item.id === state.viewed).history =
      'A long character story. '.repeat(180) + 'The final line.';
    scene.client.update(JSON.stringify(state), performance.now());
  });
  const ui = canvasUi(page);
  const raw = async (name: string) =>
    page
      .locator('.applicationCanvas')
      .evaluate(
        (canvas: any, id) => canvas.skadiControls().find((item: any) => item.name === id),
        name
      );
  await expect(ui.getByRole('scrollbar', { name: 'My team', exact: true })).toBeHidden();
  const story = ui.getByRole('textbox', { name: 'Character story', exact: true });
  await expect
    .poll(async () => (await raw('character-history')).metadata.scrollHeight)
    .toBeGreaterThan(500);
  const first = (await raw('view-female1')).bounds;
  const action = (await raw('character-outfit')).bounds;
  const bounds = await story.boundingBox();
  await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
  await page.mouse.wheel(0, 240);
  await expect
    .poll(async () => (await raw('character-history')).metadata.scrollTop)
    .toBeGreaterThan(0);
  expect((await raw('view-female1')).bounds).toEqual(first);
  expect((await raw('character-outfit')).bounds).toEqual(action);
  await story.focus();
  await page.keyboard.press('ControlOrMeta+End');
  await expect
    .poll(async () => {
      const field = (await raw('character-history')).metadata;
      return field.scrollHeight - field.clientHeight - field.scrollTop;
    })
    .toBeLessThan(1);
  await page.keyboard.press('ControlOrMeta+Home');
  await expect.poll(async () => (await raw('character-history')).metadata.scrollTop).toBe(0);
  const session = await context.newCDPSession(page);
  const touch = { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 };
  try {
    await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [touch] });
    await session.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ ...touch, y: touch.y - 50 }],
    });
    await session.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ ...touch, y: touch.y - 130 }],
    });
    await expect
      .poll(async () => (await raw('character-history')).metadata.scrollTop)
      .toBeGreaterThan(100);
    expect((await raw('view-female1')).bounds).toEqual(first);
    expect((await raw('character-outfit')).bounds).toEqual(action);
  } finally {
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await session.detach();
  }
});
