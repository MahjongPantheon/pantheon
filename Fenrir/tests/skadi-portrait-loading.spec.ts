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
import { interfaceControls } from './utils/skadi-interface';

test('SKADI-100: slow portraits show a delayed GPU spinner centered in the right half', async ({
  page,
  request,
}, info) => {
  test.setTimeout(60000);
  const inspection = await request.get(
    new URL('/app/testing/clickRippleInspection.ts', process.env.SKADI_URL).href
  );
  const engineModule = (await inspection.text()).match(/from ["']([^"']+)["']/)![1];
  await page.setViewportSize({ width: 1280, height: 768 });
  await page.clock.install();
  await page.goto(
    new URL('/screen-preview?embedded=1&screen=characters&portrait=female1', process.env.SKADI_URL)
      .href
  );
  await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
  let release!: () => void;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/assets/characters/female2.avif', async (route) => {
    await pending;
    await route.continue();
  });
  const loading = async () =>
    (await interfaceControls(page)).find((entry) => entry.name === 'portrait-loading')!;
  try {
    const target = (await interfaceControls(page)).find(
      (entry) => entry.name === 'view-female2'
    )!.bounds;
    await page.clock.pauseAt(new Date(Date.now() + 1000));
    await page.mouse.click(target.x + target.width / 2, target.y + target.height / 2);
    await page.clock.runFor(450);
    expect((await loading()).visible).toBe(false);
    expect(
      (await interfaceControls(page)).find((entry) => entry.name === 'portrait-artwork-error')!.text
    ).toBe('');
    await page.clock.runFor(650);
    expect((await loading()).visible).toBe(true);
    const bounds = (await loading()).bounds;
    expect(bounds.x + bounds.width / 2).toBeCloseTo(960, 0);
    expect(bounds.y + bounds.height / 2).toBeCloseTo(384, 0);
    await page.evaluate(async (path) => {
      const { EngineStore } = await import(path);
      const texture = EngineStore.LastCreatedScene.textures.find(
        (entry: { name: string }) => entry.name === 'skadi_application_ui'
      );
      const trace = { draws: 0 };
      const observer = texture.onEndRenderObservable.add(() => trace.draws++);
      Object.assign(window, {
        spinnerDraws: () => {
          texture.onEndRenderObservable.remove(observer);
          return trace.draws;
        },
      });
    }, engineModule);
    const clip = { x: 936, y: 360, width: 48, height: 48 };
    const first = await page.screenshot({ clip });
    await page.clock.runFor(300);
    const second = await page.screenshot({ clip });
    expect(second).not.toEqual(first);
    expect(
      await page.evaluate(() => (window as unknown as { spinnerDraws(): number }).spinnerDraws())
    ).toBe(0);
    await info.attach('delayed-spinner', { body: second, contentType: 'image/png' });
    release();
    await page.clock.resume();
    await expect
      .poll(
        async () =>
          (await interfaceControls(page)).find((entry) => entry.name === 'menu-portrait')?.source
      )
      .toContain('/female2.avif');
    expect((await loading()).visible).toBe(false);
    await expect(
      canvasUi(page).getByRole('button', { name: 'View outfit', exact: true })
    ).toBeVisible();
  } finally {
    release();
    await page.clock.resume();
  }
});
