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

for (const [screen, action, quantity] of [
  ['challenge-offer', 'Decline', 2],
  ['challenge-lost', 'Go back', 5],
] as const) {
  test(`${screen} reveals ${quantity} crystals before returning home`, async ({ page }, info) => {
    await page.clock.install();
    await page.goto(
      new URL(`/screen-preview?embedded=1&screen=${screen}&portrait=female3`, process.env.SKADI_URL)
        .href
    );
    await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
    const ui = canvasUi(page);
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            window.__skadiUi.controls().find((control) => control.name === 'menu-portrait')?.alpha
        )
      )
      .toBe(1);
    const selected = await page.evaluate(() => window.__skadiUi.state().selected);
    await page.clock.pauseAt(new Date(Date.now() + 1000));
    await ui.getByRole('button', { name: action, exact: true }).click();
    if (screen === 'challenge-offer') {
      await page.clock.runFor(32);
      await expect(ui.getByRole('button', { name: 'Decline', exact: true })).toHaveCount(0);
      await expect(
        ui.getByText('Stay for a cup if you like. I always warm two.', { exact: true })
      ).toBeVisible();
      await expect(
        ui.getByRole('status', { name: 'Wishing crystals: 2', exact: true })
      ).toHaveCount(0);
      await ui.getByRole('button', { name: 'Go back', exact: true }).click();
    }
    const artwork = () =>
      page.evaluate(() =>
        window.__skadiUi.controls().find((control) => control.name === 'reward-art')
      );
    await expect
      .poll(async () => {
        await page.clock.runFor(16);
        return (await artwork())?.alpha;
      })
      .toBe(0);
    await expect(
      ui.getByRole('status', { name: 'Wishing crystals: ' + quantity, exact: true })
    ).toHaveText(String(quantity));
    await page.clock.runFor(700);
    expect((await artwork())!.alpha).toBeGreaterThan(0);
    expect((await artwork())!.alpha).toBeLessThan(1);
    await page.clock.runFor(1000);
    expect((await artwork())!.alpha).toBe(1);
    await page.screenshot({ path: info.outputPath(screen + '-crystals.png') });
    await ui.getByRole('button', { name: 'Go back', exact: true }).click();
    await page.clock.runFor(32);
    await expect.poll(() => page.evaluate(() => window.__skadiUi.state().screen)).toBe('home');
    await expect
      .poll(async () => {
        await page.clock.runFor(32);
        return page.evaluate(
          () =>
            window.__skadiUi.controls().find((control) => control.name === 'menu-portrait')
              ?.metadata?.characterId
        );
      })
      .toBe(selected);
  });
}

test('using consecutive tickets restarts an identical crystal reveal', async ({ page }) => {
  test.setTimeout(60_000);
  await page.clock.install();
  await page.goto(
    new URL('/screen-preview?embedded=1&screen=home&portrait=female1', process.env.SKADI_URL).href
  );
  await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
  const ui = canvasUi(page);
  await ui.getByRole('button', { name: 'Silver tickets: 3', exact: true }).click();
  const ticket = ui.getByRole('dialog', { name: 'Silver lucky ticket', exact: true });
  const use = ticket.getByRole('button', { name: 'Use ticket · +2 crystals', exact: true });
  const reward = ui.getByRole('dialog', { name: 'Invitation at Little Sparrow', exact: true });
  const artwork = () =>
    page.evaluate(() => window.__skadiUi.controls().find((entry) => entry.name === 'reward-art'));
  const glow = () =>
    page.evaluate(() => window.__skadiUi.controls().find((entry) => entry.name === 'reward-glow'));
  await use.click();
  await expect.poll(async () => (await artwork())?.alpha).toBe(1);
  await page.clock.pauseAt(new Date(Date.now() + 1000));
  await reward.getByRole('button', { name: 'Go back', exact: true }).click();
  await page.clock.runFor(32);
  for (const remaining of [1, 0]) {
    await expect(reward).toBeHidden();
    await use.click();
    await page.clock.runFor(32);
    await expect(reward.getByRole('status')).toHaveText('2');
    expect((await artwork())!.alpha).toBe(0);
    expect((await glow())!.alpha).toBeLessThan(0.1);
    await page.clock.runFor(700);
    const halfway = (await artwork())!.alpha;
    expect(halfway).toBeGreaterThan(0);
    expect(halfway).toBeLessThan(1);
    await page.clock.runFor(1000);
    expect((await artwork())!.alpha).toBe(1);
    await reward.getByRole('button', { name: 'Go back', exact: true }).click();
    await page.clock.runFor(32);
    await expect(
      ticket.getByRole('text', { name: 'Silver tickets: ' + remaining, exact: true })
    ).toHaveText(String(remaining));
  }
});

for (const screen of ['reward-character', 'reward-gems']) {
  test(`SKADI-101: ${screen} animates prepared pixels without canvas compositing`, async ({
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
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });
    await page.goto(
      new URL('/screen-preview?embedded=1&screen=' + screen, process.env.SKADI_URL).href
    );
    await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            window.__skadiUi
              .controls()
              .filter(
                (entry) =>
                  ['reward-art', 'reward-glow'].includes(entry.name) &&
                  (entry.metadata as { artworkUploads?: number })?.artworkUploads === 1
              ).length
        )
      )
      .toBe(2);
    await page.clock.pauseAt(new Date(Date.now() + 1000));
    await page.clock.runFor(450);
    await page.evaluate(async (path) => {
      const { EngineStore } = await import(path);
      const texture = EngineStore.LastCreatedScene.textures.find(
        (entry: { name: string }) => entry.name === 'skadi_application_ui'
      );
      const trace = { draws: 0 };
      const observer = texture.onEndRenderObservable.add(() => trace.draws++);
      Object.assign(window, {
        rewardCanvasDraws: () => {
          texture.onEndRenderObservable.remove(observer);
          return trace.draws;
        },
      });
    }, engineModule);
    const clip = { x: 420, y: 120, width: 440, height: 490 };
    const before = await page.screenshot({ clip });
    await page.clock.runFor(700);
    const after = await page.screenshot({ clip });
    expect(after).not.toEqual(before);
    expect(
      await page.evaluate(() =>
        (window as unknown as { rewardCanvasDraws(): number }).rewardCanvasDraws()
      )
    ).toBe(0);
    await page.clock.runFor(1000);
    if (screen === 'reward-gems') {
      const ui = canvasUi(page);
      await expect(ui.getByRole('status', { name: 'Wishing crystals: 1', exact: true })).toHaveText(
        '1'
      );
      const controls = await page.evaluate(() => window.__skadiUi.controls());
      const icon = controls.find((entry) => entry.name === 'reward-art')!.bounds;
      const count = controls.find((entry) => entry.name === 'reward-count')!.bounds;
      expect(Math.abs(count.x + count.width - icon.x - icon.width)).toBeLessThanOrEqual(1);
      expect(Math.abs(count.y + count.height - icon.y - icon.height)).toBeLessThanOrEqual(1);
      expect(controls.find((entry) => entry.name === 'reward-caption')).toBeUndefined();
    }
    await page.screenshot({ path: info.outputPath(screen + '.png') });
    expect(errors).toEqual([]);
  });
}

test('SKADI-102: declarations reuse portraits and titles without repainting the avatar backdrop', async ({
  page,
}) => {
  test.setTimeout(90000);
  await page.clock.install();
  await page.goto(new URL('/__scene-tests__', process.env.SKADI_URL).href);
  await expect.poll(() => page.evaluate(() => !!window.__skadiSceneTest)).toBe(true);
  await page.evaluate(() => window.__skadiSceneTest.whenIdle());
  await page.clock.pauseAt(new Date(Date.now() + 1000));
  const before = await page.evaluate(() => window.__skadiSceneTest.hudPaints());
  for (const action of ['ron', 'tsumo'] as const) {
    await page.evaluate((type) => window.__skadiSceneTest.declareWin(type, 1), action);
    await page.clock.runFor(1350);
  }
  const after = await page.evaluate(() => window.__skadiSceneTest.hudPaints());
  const cached = Object.keys(after).filter(
    (name) =>
      name.startsWith('skadi_cut_in_') ||
      name === 'skadi_declaration_titles' ||
      name === 'skadi_hud_backdrop'
  );
  expect(cached.length).toBeGreaterThanOrEqual(5);
  for (const name of cached) expect(after[name] - before[name]).toBe(0);
});
