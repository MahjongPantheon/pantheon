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

test('Skadi material backs: reference textures render, persist and stay local', async ({
  page,
}, info) => {
  test.setTimeout(150_000);
  await page.setViewportSize({ width: 1280, height: 816 });
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(new URL('/__scene-tests__?audio', process.env.SKADI_URL).href);
  await page.waitForFunction(() => !!window.__skadiSceneTest);
  await page.evaluate(() => window.__skadiSceneTest.whenIdle());
  const original = await page.evaluate(() => window.__skadiSceneTest.customization());
  expect(original.back.id).toBe('cedar');
  expect(original.back.rotation).toBeCloseTo(Math.PI / 2);
  expect(original.back.placements.length).toBeGreaterThan(100);
  expect(new Set(original.back.placements.map((tile) => tile.crop.join(','))).size).toBe(
    original.back.placements.length
  );
  // Renderer fixture: purchase and equip UI is covered by the real-service shop test.
  for (const id of ['obsidian', 'cedar', 'glacier', 'ember', 'porcelain']) {
    await page.evaluate(async (backId) => {
      const path = '/app/gui/settings/shopSelection.ts';
      const { applyShopSelection } = await import(path);
      applyShopSelection(['stick:classic', 'surface:1', 'back:' + backId], 101);
    }, id);
    await expect
      .poll(
        async () => (await page.evaluate(() => window.__skadiSceneTest.customization())).back.id
      )
      .toBe(id);
    const selected = await page.evaluate(() => window.__skadiSceneTest.customization());
    expect(selected.back.color).toBe('#FFFFFF');
    expect(selected.back.rotation).toBeCloseTo(id === 'cedar' ? Math.PI / 2 : 0);
    expect(selected.back.texture).toContain('/back-' + id + '.avif');
    expect(selected.shared).toEqual(original.shared);
    expect(selected.back.placements).toEqual(original.back.placements);
    const size = await page.evaluate(async (source) => {
      const image = new Image();
      image.src = source;
      await image.decode();
      return [image.naturalWidth, image.naturalHeight];
    }, selected.back.texture!);
    expect(size).toEqual([512, 512]);
    await page.screenshot({ path: info.outputPath(id + '-table.png') });
  }
  await page.reload();
  await page.waitForFunction(() => !!window.__skadiSceneTest);
  await page.evaluate(() => window.__skadiSceneTest.whenIdle());
  expect((await page.evaluate(() => window.__skadiSceneTest.customization())).back.id).toBe(
    'porcelain'
  );
  expect(errors).toEqual([]);
});

test('Skadi texture placement: production offsets are random per tile and stable between frames', async ({
  page,
}) => {
  test.setTimeout(60_000);
  await page.goto(new URL('/__scene-tests__?randomBacks', process.env.SKADI_URL).href);
  await page.waitForFunction(() => !!window.__skadiSceneTest);
  await page.evaluate(() => window.__skadiSceneTest.whenIdle());
  const before = (await page.evaluate(() => window.__skadiSceneTest.customization())).back
    .placements;
  expect(before.length).toBeGreaterThan(100);
  expect(new Set(before.map((tile) => tile.crop.join(','))).size).toBe(before.length);
  for (const { crop } of before) {
    expect(crop[2]).toBe(0.625);
    for (const offset of crop.slice(0, 2)) {
      expect(offset).toBeGreaterThanOrEqual(0);
      expect(offset).toBeLessThanOrEqual(1 - crop[2]);
    }
  }
  await page.evaluate(() => new Promise(requestAnimationFrame));
  expect(
    (await page.evaluate(() => window.__skadiSceneTest.customization())).back.placements
  ).toEqual(before);
  await page.reload();
  await page.waitForFunction(() => !!window.__skadiSceneTest);
  await page.evaluate(() => window.__skadiSceneTest.whenIdle());
  const after = (await page.evaluate(() => window.__skadiSceneTest.customization())).back
    .placements;
  expect(after.map((tile) => tile.crop)).not.toEqual(before.map((tile) => tile.crop));
});

test('Skadi customization: backs and sticks persist while declaration effects are automatic', async ({
  page,
}) => {
  test.setTimeout(150000);
  await page.setViewportSize({ width: 1280, height: 816 });
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(new URL('/__scene-tests__?audio', process.env.SKADI_URL).href);
  await page.waitForFunction(() => !!window.__skadiSceneTest);
  await page.evaluate(() => window.__skadiSceneTest.whenIdle());
  const ui = canvasUi(page);
  await ui.getByRole('button', { name: 'Settings', exact: true }).click();
  await expect(ui.getByRole('button', { name: 'Customization', exact: true })).toBeHidden();
  await expect(ui.getByRole('button', { name: 'Tile backs', exact: true })).toBeHidden();
  await expect(ui.getByRole('button', { name: 'Riichi effects', exact: true })).toBeHidden();
  await expect(ui.getByRole('button', { name: 'Win effects', exact: true })).toBeHidden();
  await page.evaluate(async () => {
    const path = '/app/gui/settings/shopSelection.ts';
    const { applyShopSelection } = await import(path);
    applyShopSelection(['back:obsidian', 'stick:fish', 'surface:1'], 101);
  });
  await expect
    .poll(async () => (await page.evaluate(() => window.__skadiSceneTest.customization())).back.id)
    .toBe('obsidian');
  await expect(ui.getByRole('button', { name: 'Riichi sticks', exact: true })).toBeHidden();
  await page.screenshot({ path: 'test-results/customization-backs-and-sticks.png' });
  await page.keyboard.press('Escape');
  await page.evaluate(() =>
    window.__skadiSceneTest.customize({
      101: { riichiStick: 'fish' },
      '-1': { riichiStick: 'wand' },
      '-2': { riichiStick: 'feather' },
      '-3': { riichiStick: 'drumstick' },
    })
  );
  await page.evaluate(() => window.__skadiSceneTest.whenIdle());
  const sticks = await page.evaluate(() => window.__skadiSceneTest.riichiSticks());
  expect(sticks.map((stick) => stick.cosmetic)).toEqual(['fish', 'wand', 'feather', 'drumstick']);
  for (const stick of sticks) {
    expect(stick.slot.inside).toBe(true);
    expect(stick.slot.bottom).toBeGreaterThan(stick.slot.floorHeight + 0.005);
  }
  for (const seat of [0, 1, 2, 3]) {
    await page.evaluate((value) => window.__skadiSceneTest.declareRiichi(value), seat);
    await expect
      .poll(async () =>
        (await page.evaluate(() => window.__skadiSceneTest.customization())).effects.map(
          (effect) => effect.cosmeticEffect
        )
      )
      .toContain(seat === 0 ? 'moon' : 'seal');
    await page.screenshot({ path: `test-results/default-riichi-${seat}.png` });
    await page.evaluate(() => window.__skadiSceneTest.whenIdle());
    await expect
      .poll(
        async () =>
          (await page.evaluate(() => window.__skadiSceneTest.customization())).effects.length
      )
      .toBe(0);
  }
  await page.reload();
  await page.waitForFunction(() => !!window.__skadiSceneTest);
  await page.evaluate(() => window.__skadiSceneTest.whenIdle());
  expect((await page.evaluate(() => window.__skadiSceneTest.customization())).preferences).toEqual({
    tileBack: 'obsidian',
    riichiStick: 'fish',
  });
  expect(errors).toEqual([]);
});

for (const [type, seat, style] of [
  ['ron', 0, 'aurora'],
  ['ron', 1, 'gravity'],
  ['tsumo', 0, 'aurora'],
  ['tsumo', 2, 'gravity'],
] as const) {
  test(`SKADI-080: ${type} at seat ${seat} automatically uses ${style} at the physical tile`, async ({
    page,
  }) => {
    test.setTimeout(90000);
    await page.setViewportSize({ width: 1280, height: 816 });
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.addInitScript(() =>
      localStorage.setItem(
        'skadi.cosmetics',
        JSON.stringify({
          tileBack: 'porcelain',
          riichiStick: 'wand',
          riichiEffect: 'none',
          winEffect: 'none',
        })
      )
    );
    await page.goto(new URL('/__scene-tests__', process.env.SKADI_URL).href);
    await page.waitForFunction(() => !!window.__skadiSceneTest);
    await page.evaluate(() => window.__skadiSceneTest.whenIdle());
    if (type === 'ron') {
      await page.evaluate(() => window.__skadiSceneTest.declareRiichi(0));
      await page.evaluate(() => window.__skadiSceneTest.whenIdle());
      await expect
        .poll(
          async () =>
            (await page.evaluate(() => window.__skadiSceneTest.customization())).effects.length
        )
        .toBe(0);
    } else if (seat !== 0) {
      await page.evaluate((value) => window.__skadiSceneTest.takeTile(24, 68, value), seat);
      await page.evaluate(() => window.__skadiSceneTest.whenIdle());
    }
    const before = await page.evaluate(() => window.__skadiSceneTest.inspect());
    const candidates = before.tiles.filter((tile) =>
      type === 'ron'
        ? tile.tileId === 0 && tile.zone === 'discard'
        : tile.seat === seat && tile.zone === 'hand'
    );
    expect(candidates.length).toBeGreaterThan(0);
    await page.evaluate(
      (command) => window.__skadiSceneTest.declareWin(command.type, command.seat),
      { type, seat }
    );
    if (type === 'tsumo') {
      await page.evaluate((winnerSeat) => {
        const drawnTile = winnerSeat === 0 ? 0 : 24;
        window.__skadiSceneTest.previewRoundResult(
          'tsumo',
          false,
          { hand: [4, 8, 12, drawnTile], drawnTile },
          [],
          false,
          undefined,
          undefined,
          undefined,
          winnerSeat
        );
      }, seat);
    }
    await expect
      .poll(async () =>
        (await page.evaluate(() => window.__skadiSceneTest.customization())).effects.map(
          (effect) => effect.cosmeticEffect
        )
      )
      .toContain(style);
    const active = (
      await page.evaluate(() => window.__skadiSceneTest.customization())
    ).effects.find((effect) => effect.cosmeticEffect === style)!;
    const shownTiles =
      type === 'tsumo'
        ? (await page.evaluate(() => window.__skadiSceneTest.inspect())).tiles.filter(
            (tile) =>
              tile.seat === seat && tile.zone === 'reveal' && tile.tileId === (seat === 0 ? 0 : 24)
          )
        : candidates;
    expect(
      shownTiles.some(
        (tile) =>
          Math.hypot(
            tile.worldPosition[0] - active.anchor[0],
            tile.worldPosition[2] - active.anchor[2]
          ) < 0.02
      )
    ).toBe(true);
    expect(active.diameter / active.tileWidth).toBeCloseTo(3.5);
    expect(active.anchor.every(Number.isFinite)).toBe(true);
    await page.screenshot({ path: `test-results/default-win-${type}-${seat}.png` });
    await page.evaluate(() => window.__skadiSceneTest.whenIdle());
    await expect
      .poll(
        async () =>
          (await page.evaluate(() => window.__skadiSceneTest.customization())).effects.length
      )
      .toBe(0);
    expect((await page.evaluate(() => window.__skadiSceneTest.customization())).effectLayers).toBe(
      0
    );
    await page.evaluate(
      (command) => window.__skadiSceneTest.declareWin(command.type, command.seat),
      { type, seat }
    );
    await page.evaluate(() => window.__skadiSceneTest.whenIdle());
    expect((await page.evaluate(() => window.__skadiSceneTest.customization())).effects).toEqual(
      []
    );
    expect(errors).toEqual([]);
  });
}
