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

test('menu and AI-game toggles consistently use gold for on and purple for off', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.setFixedTime(new Date('2026-07-01T12:00:00Z'));
  await page.addInitScript(() => {
    localStorage.setItem(
      'skadi.audio',
      JSON.stringify({ music: false, effects: true, voices: true })
    );
    localStorage.setItem('skadi.input.rightClick', 'true');
    localStorage.setItem('skadi.input.doubleClick', 'false');
  });
  const palettes: number[][][] = [];
  for (const screen of ['home', 'game-actions']) {
    await page.goto(
      new URL(`/screen-preview?embedded=1&screen=${screen}`, process.env.SKADI_URL).href
    );
    await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
    const ui = canvasUi(page);
    await ui.getByRole('button', { name: 'Settings', exact: true }).click();
    const right = ui.getByRole('checkbox', { name: 'Right-click', exact: true });
    const double = ui.getByRole('checkbox', { name: 'Double-click', exact: true });
    for (const changed of [false, true]) {
      if (changed) {
        await ui.getByRole('button', { name: 'Music: off', exact: true }).click();
        await ui.getByRole('button', { name: 'Effects: on', exact: true }).click();
        await right.click();
        await double.click();
      }
      const music = ui.getByRole('button', {
        name: changed ? 'Music: on' : 'Music: off',
        exact: true,
      });
      const effects = ui.getByRole('button', {
        name: changed ? 'Effects: off' : 'Effects: on',
        exact: true,
      });
      await expect(music).toHaveAttribute('aria-pressed', String(changed));
      await expect(effects).toHaveAttribute('aria-pressed', String(!changed));
      await expect(right).toHaveAttribute('aria-checked', String(!changed));
      await expect(double).toHaveAttribute('aria-checked', String(changed));
      await page.mouse.move(640, 770);
      const bounds = await Promise.all(
        [music, effects, right, double].map((control) => control.boundingBox())
      );
      const screenshot = await page.screenshot({ scale: 'css' });
      const colors = await page.evaluate(
        async ({ source, boxes }) => {
          const image = new Image();
          image.src = 'data:image/png;base64,' + source;
          await image.decode();
          const canvas = document.createElement('canvas');
          canvas.width = image.width;
          canvas.height = image.height;
          const context = canvas.getContext('2d')!;
          context.drawImage(image, 0, 0);
          return boxes.map((box) =>
            Array.from(
              context.getImageData(
                Math.round(box.x + 16),
                Math.round(box.y + box.height * 0.78),
                1,
                1
              ).data
            ).slice(0, 3)
          );
        },
        { source: screenshot.toString('base64'), boxes: bounds }
      );
      const gold = [81, 65, 47];
      const purple = [60, 41, 74];
      expect(colors).toEqual(changed ? [gold, purple, purple, gold] : [purple, gold, gold, purple]);
      palettes.push(colors);
    }
  }
  expect(palettes.slice(0, 2)).toEqual(palettes.slice(2));
});

async function expectCompactPanel(ui: ReturnType<typeof canvasUi>) {
  const controls = await ui.all();
  const panel = controls.find((control) => control.name === 'game-settings-panel')!.bounds;
  const sections = controls.filter(
    (control) => control.role === 'group' && control.name.startsWith('settings-')
  );
  const contents = controls.filter(
    ({ visible, role, bounds, groups }) =>
      // The replay strip can still be visible underneath the modal.
      groups?.includes('game-settings-screen') &&
      visible &&
      ['group', 'button', 'checkbox', 'radio', 'slider'].includes(role) &&
      bounds.x >= panel.x &&
      bounds.x + bounds.width <= panel.x + panel.width &&
      bounds.y > panel.y &&
      bounds.y + bounds.height <= panel.y + panel.height
  );
  const contentBottom = Math.max(...contents.map(({ bounds }) => bounds.y + bounds.height));
  const scale = panel.width / 1100;
  // Panel and final control round their edges independently at fitted densities.
  expect(Math.abs(panel.y + panel.height - contentBottom - 32 * scale)).toBeLessThanOrEqual(1);
  for (const section of sections) {
    expect(section.inViewport).toBe(true);
    expect(section.bounds.y).toBeGreaterThan(panel.y);
  }
}

for (const [season, date, viewport] of [
  ['Snow effect', '2026-12-25T12:00:00Z', { width: 1280, height: 768 }],
  ['Sakura effect', '2027-04-01T12:00:00Z', { width: 640, height: 480 }],
] as const) {
  test(`settings groups its options and keeps the external close button usable with ${season}`, async ({
    page,
  }, info) => {
    await page.setViewportSize(viewport);
    await page.clock.setFixedTime(new Date(date));
    await page.goto(new URL('/screen-preview?embedded=1&screen=home', process.env.SKADI_URL).href);
    await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
    const ui = canvasUi(page);
    await ui.getByRole('button', { name: 'Settings', exact: true }).click();
    await expect(ui.getByRole('text', { name: 'Game settings', exact: true })).toHaveCount(0);
    const sections = ['Sounds & music', 'Skip & tsumogiri', 'Language', 'Other'];
    let bottom = 0;
    for (const name of sections) {
      const group = ui.getByRole('group', { name, exact: true });
      await expect(group.getByRole('heading', { name, exact: true })).toBeVisible();
      const bounds = await group.boundingBox();
      expect(bounds.y).toBeGreaterThan(bottom);
      bottom = bounds.y + bounds.height;
    }
    const artwork = ui.getByRole('group', { name: 'Tile artwork', exact: true });
    await expect(artwork.getByRole('radio')).toHaveCount(3);
    const choices = await artwork.getByRole('radio').all();
    for (const choice of choices) expect(choice.visible && choice.inViewport).toBe(true);
    await artwork.getByRole('radio', { name: 'Warl0ckNet', exact: true }).click();
    await expect(artwork.getByRole('radio', { name: 'Warl0ckNet', exact: true })).toHaveAttribute(
      'aria-checked',
      'true'
    );
    const audio = ui.getByRole('group', { name: 'Sounds & music', exact: true });
    await expect(audio.getByRole('slider')).toHaveCount(3);
    const controls = ui.getByRole('group', { name: 'Skip & tsumogiri', exact: true });
    await expect(controls.getByRole('checkbox')).toHaveCount(2);
    const shortcut = controls.getByRole('checkbox', { name: 'Right-click', exact: true });
    await shortcut.click();
    await expect(shortcut).toHaveAttribute('aria-checked', 'false');
    const other = ui.getByRole('group', { name: 'Other', exact: true });
    await expect(other.getByRole('button', { name: 'Zen mode', exact: true })).toBeVisible();
    const seasonal = other.getByRole('checkbox', { name: season, exact: true });
    await seasonal.click();
    await expect(seasonal).toHaveAttribute('aria-checked', 'false');
    const languages = ui.getByRole('group', { name: 'Language', exact: true });
    const flags = await languages.getByRole('radio').all();
    expect(flags).toHaveLength(8);
    const scale = viewport.width / 1280;
    for (const flag of flags) {
      expect(flag.visible && flag.inViewport).toBe(true);
      expect(flag.bounds.width / scale).toBeGreaterThanOrEqual(50);
      expect(flag.bounds.width / scale).toBeLessThanOrEqual(52);
      expect(flag.bounds.height / scale).toBeGreaterThanOrEqual(28);
      expect(flag.bounds.height / scale).toBeLessThanOrEqual(30);
    }
    const panel = (await ui.all()).find((control) => control.name === 'game-settings-panel')!;
    const close = ui.getByRole('button', { name: 'Close settings', exact: true });
    const closeBounds = await close.boundingBox();
    expect(closeBounds.x).toBeGreaterThan(panel.bounds.x + panel.bounds.width);
    expect(closeBounds.y).toBeLessThan(panel.bounds.y);
    await expectCompactPanel(ui);
    await page.screenshot({ path: info.outputPath('settings.png') });
    await languages.getByRole('radio', { name: 'Русский', exact: true }).click();
    for (const name of [
      'Звуки и музыка',
      'Пропуск и цумогири',
      'Язык',
      'Рисунки на тайлах',
      'Прочее',
    ]) {
      await expect(ui.getByRole('group', { name, exact: true })).toBeVisible();
    }
    await page.screenshot({ path: info.outputPath('settings-ru.png') });
    await ui.getByRole('button', { name: 'Закрыть настройки', exact: true }).click();
    await expect(ui.getByRole('dialog', { name: 'Настройки игры', exact: true })).toBeHidden();
    await ui.getByRole('button', { name: 'Настройки', exact: true }).click();
    await ui.getByRole('radio', { name: 'English', exact: true }).click();
    await expect(shortcut).toHaveAttribute('aria-checked', 'false');
    await expect(seasonal).toHaveAttribute('aria-checked', 'false');
  });
}

test('in-game settings keep language and controls available without an empty Other section', async ({
  page,
}) => {
  await page.goto(
    new URL('/screen-preview?embedded=1&screen=game-actions', process.env.SKADI_URL).href
  );
  await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
  const ui = canvasUi(page);
  await ui.getByRole('button', { name: 'Settings', exact: true }).click();
  await expect(
    ui.getByRole('group', { name: 'Skip & tsumogiri', exact: true }).getByRole('checkbox')
  ).toHaveCount(2);
  await expect(
    ui.getByRole('group', { name: 'Language', exact: true }).getByRole('radio')
  ).toHaveCount(8);
  await expect(ui.getByRole('group', { name: 'Other', exact: true })).toHaveCount(0);
  await expectCompactPanel(ui);
  await ui.getByRole('button', { name: 'Close settings', exact: true }).click();
  await expect(ui.getByRole('dialog', { name: 'Game settings', exact: true })).toBeHidden();
});

for (const screen of ['watch-table', 'replay-table']) {
  test(`${screen} settings omit playing shortcuts and close the gap between audio and language`, async ({
    page,
  }, info) => {
    await page.goto(
      new URL(`/screen-preview?embedded=1&screen=${screen}`, process.env.SKADI_URL).href
    );
    await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
    const ui = canvasUi(page);
    await ui.getByRole('button', { name: 'Settings', exact: true }).click();
    await expect(ui.getByRole('group', { name: 'Skip & tsumogiri', exact: true })).toHaveCount(0);
    await expect(ui.getByRole('checkbox', { name: 'Right-click', exact: true })).toHaveCount(0);
    await expect(ui.getByRole('checkbox', { name: 'Double-click', exact: true })).toHaveCount(0);
    const audio = ui.getByRole('group', { name: 'Sounds & music', exact: true });
    const language = ui.getByRole('group', { name: 'Language', exact: true });
    await expect(audio.getByRole('slider')).toHaveCount(3);
    await expect(language.getByRole('radio')).toHaveCount(8);
    const above = await audio.boundingBox();
    const below = await language.boundingBox();
    const scale = above.width / 648;
    expect(Math.abs(below.y - above.y - above.height - 24 * scale)).toBeLessThanOrEqual(1);
    await expectCompactPanel(ui);
    await page.screenshot({ path: info.outputPath('settings.png') });
    await ui.getByRole('button', { name: 'Close settings', exact: true }).click();
    await expect(ui.getByRole('dialog', { name: 'Game settings', exact: true })).toBeHidden();
  });
}
