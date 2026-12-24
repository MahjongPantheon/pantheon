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
import { expect, canvasUi } from './utils/skadi-canvas';
import { interfaceControls } from './utils/skadi-interface';

test('bot badges use the practice icon at the previous badge size with avatar shadows', async ({
  page,
}) => {
  const images: string[] = [];
  page.on('request', (request) => {
    if (request.resourceType() === 'image') images.push(request.url());
  });
  await page.goto(new URL('/__scene-tests__', process.env.SKADI_URL).href);
  await page.waitForFunction(() => !!(window as any).__skadiSceneTest);
  const practiceIcon = await page.evaluate(async (path) => {
    const { imageSources } = await import(path);
    return new URL(imageSources['../../../assets/practice.svg'], location.href).href;
  }, '/app/gui/helpers/graphicsSources.ts');
  expect(practiceIcon).toMatch(/\.png$/);
  for (const [width, height] of [
    [960, 720],
    [640, 480],
  ]) {
    await page.setViewportSize({ width, height });
    await page.evaluate(() => (window as any).__skadiSceneTest.whenIdle());
    await expect(canvasUi(page).getByRole('img', { name: 'Bot', exact: true })).toHaveCount(3);
    await expect(canvasUi(page).getByText('AI', { exact: true })).toHaveCount(0);
    const badges = await page.locator('canvas.applicationCanvas').evaluate((canvas) => {
      const controls = (canvas as any).skadiControls();
      return [1, 2, 3].map((side) => ({
        icon: controls.find((c: any) => c.name === `hud-bot-icon-${side}`),
        avatar: controls.find((c: any) => c.name === `hud-avatar-${side}`),
        shadow: controls.find((c: any) => c.name === `hud-player-shadow-${side}`).metadata,
      }));
    });
    for (const { icon, avatar, shadow } of badges) {
      expect(icon).toMatchObject({
        role: 'img',
        visible: true,
        source: practiceIcon,
        metadata: { shadow: { blur: 16, offsetX: 3, offsetY: 5, clipped: false } },
      });
      expect(icon.metadata.shadow).toEqual(shadow);
      const scale = avatar.bounds.width / 112;
      expect(Math.abs(icon.bounds.width - 28 * scale)).toBeLessThanOrEqual(1);
      expect(Math.abs(icon.bounds.height - 21 * scale)).toBeLessThanOrEqual(1);
      expect(Math.abs(icon.bounds.x - avatar.bounds.x - 88 * scale)).toBeLessThanOrEqual(1);
      expect(Math.abs(icon.bounds.y - avatar.bounds.y + 4 * scale)).toBeLessThanOrEqual(1);
    }
    await page.screenshot({ path: test.info().outputPath(`bot-icons-${width}.png`) });
  }
  expect(images.filter((url) => url === practiceIcon)).toHaveLength(1);
});

test('the challenged character leaves its avatar badge space empty', async ({ page }) => {
  await page.goto(
    new URL(
      '/screen-preview?embedded=1&screen=game-challenge&portrait=female3',
      process.env.SKADI_URL
    ).href
  );
  await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
  const ui = canvasUi(page);
  await expect(ui.getByRole('img', { name: 'Bot', exact: true })).toHaveCount(2);
  const { challenge, side } = await page.evaluate(async () => {
    const path = '/app/testing/sceneInspection.ts';
    const state = (await import(path)).currentScene().state();
    return {
      challenge: state.challenge,
      side:
        (state.players.findIndex(
          (player: { id: number }) => player.id === state.challenge.targetPlayer
        ) -
          state.currentRound.playerIndex +
          4) %
        4,
    };
  });
  const original = (await interfaceControls(page)).find(
    (control) => control.name === `hud-avatar-${side}`
  )!.bounds;
  const checkEmpty = async () => {
    const controls = await interfaceControls(page);
    expect(
      controls.some((control) =>
        [`hud-bot-icon-${side}`, `hud-rank-stars-${side}`].includes(control.name)
      )
    ).toBe(false);
    expect(controls.find((control) => control.name === `hud-avatar-${side}`)!.bounds).toEqual(
      original
    );
  };
  await checkEmpty();
  await page.screenshot({ path: test.info().outputPath('challenge-empty-badge.png') });
  // The same prepared player group must update when challenge metadata changes.
  for (const active of [false, true]) {
    await page.evaluate(
      async (incomingChallenge) => {
        const path = '/app/testing/sceneInspection.ts';
        const scene = (await import(path)).currentScene();
        const state = scene.state();
        state.challenge = incomingChallenge;
        scene.client.update(JSON.stringify(state), performance.now());
        await window.__skadiUi.frame();
      },
      active ? challenge : undefined
    );
    await expect(ui.getByRole('img', { name: 'Bot', exact: true })).toHaveCount(active ? 2 : 3);
    if (active) await checkEmpty();
  }
});
