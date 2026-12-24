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

import { authUi, createReturningSkadiAccounts as createTestAccounts } from './utils/skadi-auth';
import { canvasUi, expect, type CanvasLocator } from './utils/skadi-canvas';
import { test, addonContext } from './utils/addon-test';
import { createPantheonEvent } from './utils/pantheon-event';
import { interfaceControls, interfaceScreen } from './utils/skadi-interface';
import { withScreenshotsOnTestFail } from './utils/screenshots';

withScreenshotsOnTestFail();

const selection = async (field: CanvasLocator) => (await field.snapshot())?.selection;

test('chat caret and selection highlight stay vertically centered after resizing', async ({
  page,
}, info) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(
    new URL('/screen-preview?embedded=1&screen=event-lobby', process.env.SKADI_URL).href
  );
  await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
  const message = canvasUi(page).getByLabel('Message', { exact: true });
  await expect
    .poll(
      async () =>
        (await interfaceControls(page)).find((control) => control.text === 'Message')?.alpha
    )
    .toBe(0.5);
  for (const width of [1280, 960, 640]) {
    await page.setViewportSize({ width, height: width === 640 ? 420 : 800 });
    await message.fill('');
    for (const [part, color] of [
      ['caret', [242, 237, 247]],
      ['selection', [99, 80, 124]],
    ] as const) {
      if (part === 'selection') {
        await message.fill('sgagasdgads');
        await message.press('ControlOrMeta+a');
        expect(
          (await interfaceControls(page)).find((control) => control.text === 'sgagasdgads')?.alpha
        ).toBe(1);
      }
      await page.evaluate(() => window.__skadiUi.frame());
      const screenshot = await page.screenshot({ clip: await message.boundingBox() });
      const ink = await page.evaluate(
        async ({ source, rgb, caret }) => {
          const image = new Image();
          image.src = 'data:image/png;base64,' + source;
          await image.decode();
          const canvas = document.createElement('canvas');
          canvas.width = image.width;
          canvas.height = image.height;
          const context = canvas.getContext('2d')!;
          context.drawImage(image, 0, 0);
          const { data } = context.getImageData(0, 0, image.width, image.height);
          const rows: number[] = [];
          for (let y = 0; y < image.height; y++) {
            for (let x = 0; x < image.width; x++) {
              const offset = (y * image.width + x) * 4;
              // A subpixel-width caret can blend entirely with the dark field.
              const neutralInk =
                caret &&
                data[offset] > 80 &&
                Math.abs(data[offset] - data[offset + 1]) < 12 &&
                Math.abs(data[offset + 1] - data[offset + 2]) < 20;
              if (
                neutralInk ||
                rgb.every((value, channel) => Math.abs(data[offset + channel] - value) < 4)
              ) {
                rows.push(y);
                break;
              }
            }
          }
          return { top: Math.min(...rows), bottom: Math.max(...rows), height: image.height };
        },
        { source: screenshot.toString('base64'), rgb: color, caret: part === 'caret' }
      );
      expect(Number.isFinite(ink.top), `${part} is actually painted at width ${width}`).toBe(true);
      expect(
        Math.abs((ink.top + ink.bottom + 1 - ink.height) / 2),
        `${part} is centered at width ${width}`
      ).toBeLessThanOrEqual(1);
    }
    await message.press('End');
    await page.screenshot({ path: info.outputPath(`chat-caret-centered-${width}.png`) });
  }
});

test('SKADI-063: Text fields support visible selection and keep chat focus during updates', async ({
  page,
  request,
  browser,
}, info) => {
  test.setTimeout(180000);
  const app = await request.get(process.env.SKADI_URL!);
  await expect(app).toBeOK();
  test.skip(!(await app.text()).includes('/@vite/client'), 'Requires development GUI inspection');
  const [person] = await createTestAccounts(request, 1);
  const setup = await addonContext(browser);
  const organizer = await setup.newPage();
  const event = await createPantheonEvent(organizer, [person]);
  await setup.close();
  await page.setViewportSize({ width: 1100, height: 800 });
  await page.goto(process.env.SKADI_URL!);
  await expect(authUi(page).getByLabel('Email', { exact: true })).toBeVisible({
    timeout: 30_000,
  });
  await interfaceScreen(page, 'login');
  await expect(page.locator('button, input, textarea, select, [contenteditable]')).toHaveCount(0);
  const form = authUi(page);
  await form.getByRole('tab', { name: 'Log in with email', exact: true }).focus();
  await page.keyboard.press('Tab');
  const email = form.getByLabel('Email', { exact: true });
  const password = form.getByLabel('Password', { exact: true });
  await expect(email).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(password).toBeFocused();
  await email.fill(person.email);
  await password.fill(person.password);
  await password.press('Enter');
  await interfaceScreen(page, 'home');

  await canvasUi(page).getByRole('button', { name: 'Event lobbies', exact: true }).click();
  await canvasUi(page).getByRole('button', { name: event.title, exact: true }).click();
  await interfaceScreen(page, 'lobby');
  const message = canvasUi(page).getByLabel('Message', { exact: true });
  const sender = await page.context().newPage();
  await sender.goto(process.env.SKADI_URL!);
  await expect(
    canvasUi(sender).getByRole('button', { name: 'Common lobby', exact: true })
  ).toBeVisible({ timeout: 30_000 });
  await interfaceScreen(sender, 'home');
  await canvasUi(sender).getByRole('button', { name: 'Event lobbies', exact: true }).click();
  await canvasUi(sender).getByRole('button', { name: event.title, exact: true }).click();
  await interfaceScreen(sender, 'lobby');
  await test.step('Keep text, selection and focus through send, echo and resize', async () => {
    await message.fill('Focus regression check');
    await message.press('Enter');
    await expect(
      canvasUi(page).getByText(/Focus regression check/, { exact: false })
    ).toBeVisible();
    const usernameStyle = async () =>
      (await interfaceControls(page))
        .filter(
          (control) =>
            control.name.startsWith('chat-message-') &&
            control.fontWeight === 'bold' &&
            control.text === 'NoName: '
        )
        .map(({ text, color }) => ({ text, color }));
    await expect
      .poll(async () => (await usernameStyle()).map(({ text }) => text))
      .toEqual(['NoName: ']);
    const names = await usernameStyle();
    expect(names).toHaveLength(1);
    expect(names[0].text).toBe('NoName: ');
    expect(names[0].color).toMatch(/^#[0-9a-f]{6}$/);
    expect(names[0].color).not.toBe('#F2EDF7');
    const body = (await interfaceControls(page)).find(
      (control) =>
        control.name.startsWith('chat-message-') && control.text === 'Focus regression check'
    );
    expect(body?.color).toBe('#F2EDF7');
    expect(body?.fontWeight).not.toBe('bold');
    const spacing = await page.evaluate(async () => {
      const path = '/app/testing/sceneInspection.ts';
      const scene = (await import(path)).currentScene();
      const controls = JSON.parse(scene.client.controls());
      const name = controls.find(
        (control: any) => control.text === 'NoName: ' && control.fontWeight === 'bold'
      );
      const messageRun = controls.find((control: any) => control.text === 'Focus regression check');
      const ratio = scene.canvas.width / 1280;
      const context = document.createElement('canvas').getContext('2d')!;
      context.font = `bold ${Math.round(name.fontSize * ratio)}px 'Alice Regular',sans-serif`;
      return {
        actual: (messageRun.rect[0] - name.rect[0]) * ratio,
        expected: context.measureText('NoName: ').width,
        space: context.measureText(' ').width,
        sameRow: messageRun.rect[1] === name.rect[1],
      };
    });
    expect(spacing.sameRow).toBe(true);
    expect(spacing.space).toBeGreaterThan(0);
    // Text origins are aligned to whole physical pixels.
    expect(Math.abs(spacing.actual - spacing.expected)).toBeLessThan(1);
    await expect(message).toHaveValue('');
    await expect(message).toBeFocused();
    await message.pressSequentially('draft with selection');
    await message.press('Home');
    await message.press('Shift+ArrowRight');
    await message.press('Shift+ArrowRight');
    await expect.poll(() => selection(message)).toEqual([0, 2]);
    await canvasUi(sender).getByLabel('Message', { exact: true }).fill('An incoming focus check');
    await canvasUi(sender).getByLabel('Message', { exact: true }).press('Enter');
    await expect(
      canvasUi(page).getByText(/An incoming focus check/, { exact: false })
    ).toBeVisible();
    expect(await usernameStyle()).toEqual([names[0], names[0]]);
    await expect(message).toBeFocused();
    await expect.poll(() => selection(message)).toEqual([0, 2]);
    await page.setViewportSize({ width: 1000, height: 700 });
    await page.evaluate(() => window.__skadiUi.frame());
    expect(await usernameStyle()).toEqual([names[0], names[0]]);
    await expect(message).toBeFocused();
    await expect.poll(() => selection(message)).toEqual([0, 2]);
    await message.press('Backspace');
    await expect(message).toHaveValue('aft with selection');
    await page.screenshot({ path: info.outputPath('chat-caret.png') });
    await message.dblclick();
    await expect.poll(() => selection(message)).toEqual([0, 18]);
    await page.screenshot({ path: info.outputPath('chat-selection.png') });
    const longDraft = 'A long café draft 😀 '.repeat(8);
    await message.fill(longDraft);
    await message.press('Home');
    await message.press('Delete');
    await expect(message).toHaveValue(longDraft.slice(1));
    await message.press('End');
    await message.pressSequentially('!');
    await expect(message).toHaveValue(longDraft.slice(1) + '!');
    await message.dblclick();
    await expect.poll(() => selection(message)).toEqual([0, longDraft.length]);
  });
  await sender.close();
});
