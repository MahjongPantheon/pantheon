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

test('focus recovery blocks play immediately but only displays reconnecting after one second', async ({
  page,
}) => {
  await page.goto(new URL('/__scene-tests__', process.env.SKADI_URL).href);
  await page.waitForFunction(() => (window as any).__skadiSceneTest);
  await page.evaluate(() => (window as any).__skadiSceneTest.whenIdle());
  await page.clock.install();
  await page.clock.pauseAt(new Date(Date.now() + 1000));
  const ui = canvasUi(page);
  const recover = (resynchronizing: boolean) =>
    page.evaluate(async (value) => {
      const path = '/app/testing/sceneInspection.ts';
      const { currentScene } = await import(path);
      const scene = currentScene();
      const state = scene.state();
      state.connection = { ...state.connection, connected: true, resynchronizing: value };
      scene.client.update(JSON.stringify(state), performance.now());
    }, resynchronizing);
  await recover(true);
  await page.clock.runFor(600);
  await expect(ui.getByText('Reconnecting…', { exact: true })).toBeHidden();
  // Even the first hidden interval must reject an attempted decision.
  const tile = ui.getByRole('button', { name: 'Tile 0', exact: true });
  if (await tile.isVisible()) await tile.click();
  expect((await page.evaluate(() => (window as any).__skadiSceneTest.inspect())).actions).toEqual(
    []
  );
  await recover(false);
  await page.clock.runFor(500);
  await expect(ui.getByText('Reconnecting…', { exact: true })).toBeHidden();
  await recover(true);
  await page.clock.runFor(950);
  await expect(ui.getByText('Reconnecting…', { exact: true })).toBeHidden();
  await page.clock.runFor(80);
  await expect(ui.getByText('Reconnecting…', { exact: true })).toBeVisible();
  await recover(false);
  await page.clock.runFor(32);
  await expect(ui.getByText('Reconnecting…', { exact: true })).toBeHidden();
});
