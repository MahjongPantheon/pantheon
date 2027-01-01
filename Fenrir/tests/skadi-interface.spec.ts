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

import {
  authUi,
  chooseLogin,
  createReturningSkadiAccounts as createTestAccounts,
} from './utils/skadi-auth';
import { canvasUi, expect } from './utils/skadi-canvas';
import { test } from './utils/addon-test';
import { clickInterface, interfaceControls, interfaceScreen } from './utils/skadi-interface';
import { withScreenshotsOnTestFail } from './utils/screenshots';
import { skadiStoreModule } from './utils/skadi-hud';

withScreenshotsOnTestFail();

test('SKADI-062: menu, lobby, persistent account row and character selection', async ({
  page,
  request,
}, info) => {
  test.setTimeout(90000);
  const app = await request.get(process.env.SKADI_URL!);
  await expect(app).toBeOK();
  test.skip(!(await app.text()).includes('/@vite/client'), 'Requires development GUI inspection');
  const [person] = await createTestAccounts(request, 1);
  await page.setViewportSize({ width: 1100, height: 800 });
  await page.goto(process.env.SKADI_URL!);
  await interfaceScreen(page, 'login');
  const canvas = page.locator('.applicationCanvas');
  const originalCanvas = await canvas.elementHandle();
  const context = await canvas.evaluateHandle(
    (element: HTMLCanvasElement) => element.getContext('webgl2') ?? element.getContext('webgl')
  );
  const settledPortrait = () =>
    expect
      .poll(async () => {
        const portrait = (await interfaceControls(page)).find(
          (control) => control.name === 'menu-portrait'
        );
        return !!portrait?.visible && portrait.alpha === 1;
      })
      .toBe(true);
  const sameCanvas = async () => {
    await expect(page.locator('canvas')).toHaveCount(1);
    const box = (await canvas.boundingBox())!;
    const viewport = page.viewportSize()!;
    expect(box.width / box.height).toBeCloseTo(1280 / 768, 3);
    expect(box.x + box.width / 2).toBeCloseTo(viewport.width / 2, 0);
    expect(box.y + box.height / 2).toBeCloseTo(viewport.height / 2, 0);
    expect(await canvas.evaluate((element) => getComputedStyle(element).boxShadow)).not.toBe(
      'none'
    );
    expect(await canvas.evaluate((element, previous) => element === previous, originalCanvas)).toBe(
      true
    );
    expect(
      await canvas.evaluate((element: HTMLCanvasElement, previous) => {
        const current = element.getContext('webgl2') ?? element.getContext('webgl');
        return current === previous && !current?.isContextLost();
      }, context)
    ).toBe(true);
  };
  await sameCanvas();
  await chooseLogin(page);
  await authUi(page).getByLabel('Email', { exact: true }).fill(person.email);
  await authUi(page).getByLabel('Password', { exact: true }).fill(person.password);
  await expect(page.locator('button, input, textarea, select, [contenteditable]')).toHaveCount(0);
  await clickInterface(page, 'login-submit');
  await interfaceScreen(page, 'home');
  await expect(canvasUi(page).getByRole('button', { name: 'My team', exact: true })).toBeEnabled();
  await settledPortrait();
  await page.screenshot({ path: info.outputPath('home-desktop.png') });
  const homeControls = await canvasUi(page).all();
  const iconScale = (await canvas.boundingBox())!.width / 1280;
  for (const [buttonName, iconName] of [
    ['ticket-SILVER', 'ticket-icon-SILVER'],
    ['ticket-GOLD', 'ticket-icon-GOLD'],
    ['game-settings', 'game-settings-icon'],
    ['characters-open', 'characters-open-icon'],
  ]) {
    const button = homeControls.find((control) => control.name === buttonName)!;
    const icon = homeControls.find((control) => control.name === iconName)!;
    const paddingX = buttonName === 'game-settings' ? 12 : 16;
    // Both scaled edges can round independently to canvas pixels.
    expect(icon.bounds.x - button.bounds.x).toBeGreaterThanOrEqual(paddingX * iconScale - 2);
    expect(icon.bounds.y - button.bounds.y).toBeGreaterThanOrEqual(12 * iconScale - 2);
    expect(icon.bounds.x + icon.bounds.width).toBeLessThanOrEqual(
      button.bounds.x + button.bounds.width - paddingX * iconScale + 2
    );
    expect(icon.bounds.y + icon.bounds.height).toBeLessThanOrEqual(
      button.bounds.y + button.bounds.height - 12 * iconScale + 2
    );
  }
  const named = (name: string) => homeControls.find((control) => control.name === name)!;
  for (const name of ['characters-open', 'game-settings']) {
    expect(named(name).bounds.width).toBeCloseTo(72 * iconScale, 0);
    expect(named(name).bounds.height).toBeCloseTo(72 * iconScale, 0);
  }
  expect(homeControls.some((control) => control.name === 'shop-open')).toBe(false);
  const homeCanvas = (await canvas.boundingBox())!;
  for (const name of ['characters-open']) {
    const bounds = named(name).bounds;
    expect(homeCanvas.y + homeCanvas.height - bounds.y - bounds.height).toBeCloseTo(
      18 * iconScale,
      0
    );
  }
  expect(
    homeCanvas.x +
      homeCanvas.width -
      named('characters-open').bounds.x -
      named('characters-open').bounds.width
  ).toBeCloseTo(18 * iconScale, 0);
  const nameBlock = named('player-nickname').bounds;
  const silver = named('ticket-SILVER').bounds;
  const gold = named('ticket-GOLD').bounds;
  for (const name of ['player-nickname', 'ticket-SILVER', 'ticket-GOLD', 'coin-count'])
    expect(named(name).bounds.height).toBeCloseTo(72 * iconScale, 0);
  expect(silver.width).toBeLessThanOrEqual(145 * iconScale);
  expect(silver.x).toBeGreaterThan(nameBlock.x + nameBlock.width);
  expect(gold.x).toBeGreaterThan(silver.x + silver.width);
  expect(named('coin-count').bounds.x).toBeGreaterThan(gold.x + gold.width);
  expect(Math.abs(silver.y - nameBlock.y)).toBeLessThanOrEqual(3 * iconScale);
  const stars = (await interfaceControls(page)).find((control) => control.name === 'player-rank')!;
  expect(stars.type).toBe('Image');
  const rating = named('player-rating').bounds;
  const nickname = named('player-nickname-label').bounds;
  expect(rating.x).toBeGreaterThan(nickname.x + nickname.width);
  expect(stars.bounds.y).toBeGreaterThan(nameBlock.y);
  expect(stars.bounds.y + stars.bounds.height).toBeLessThanOrEqual(rating.y);
  expect(
    Math.abs(stars.bounds.x + stars.bounds.width / 2 - rating.x - rating.width / 2)
  ).toBeLessThanOrEqual(1);
  expect(rating.x + rating.width).toBeLessThanOrEqual(nameBlock.x + nameBlock.width + 1);
  expect(rating.y + rating.height).toBeLessThanOrEqual(nameBlock.y + nameBlock.height + 2);
  expect(named('coin-count').bounds.x + named('coin-count').bounds.width).toBeLessThan(
    named('game-settings').bounds.x
  );
  const row = async () =>
    (await interfaceControls(page)).filter((control) =>
      ['ticket-SILVER', 'ticket-GOLD', 'coin-count', 'characters-open'].includes(control.name)
    );
  const homeRow = await row();
  expect(homeRow).toHaveLength(4);
  expect(named('coin-count').bounds.height).toBeCloseTo(silver.height, 0);
  await clickInterface(page, 'common-lobby');
  await interfaceScreen(page, 'lobby');
  const back = canvasUi(page).getByRole('button', { name: 'Back', exact: true });
  const backPosition = await back.boundingBox();
  expect(backPosition.width).toBeCloseTo(72 * iconScale, 0);
  expect(backPosition.height).toBeCloseTo(72 * iconScale, 0);
  expect(
    (await interfaceControls(page)).some(
      (control) => control.name === 'menu-back-icon' && control.visible
    )
  ).toBe(true);
  const settingsPosition = await canvasUi(page)
    .getByRole('button', { name: 'Settings', exact: true })
    .boundingBox();
  const canvasBounds = (await canvas.boundingBox())!;
  // Scaled edges are rounded to canvas pixels independently.
  expect(
    Math.abs(
      settingsPosition.x +
        settingsPosition.width +
        backPosition.x -
        canvasBounds.x -
        (canvasBounds.x + canvasBounds.width)
    )
  ).toBeLessThanOrEqual(3);
  expect(Math.abs(settingsPosition.y - backPosition.y)).toBeLessThanOrEqual(2);
  const lobbyRow = await row();
  for (const original of homeRow) {
    const badge = lobbyRow.find((control) => control.name === original.name)!;
    // The added Back button can shrink flexible ticket widths; their contents and style persist.
    expect(badge).toMatchObject({
      text: original.text,
      color: original.color,
      fontFamily: original.fontFamily,
      fontSize: original.fontSize,
      alpha: original.alpha,
    });
    expect(badge.bounds.height).toBe(original.bounds.height);
    expect(badge.bounds.y).toBe(original.bounds.y);
    expect(badge.bounds.width).toBeGreaterThanOrEqual(72 * iconScale - 1);
  }
  await expect(
    canvasUi(page).getByRole('button', { name: 'Play with AI', exact: true })
  ).toBeEnabled();
  const lobbyControls = await interfaceControls(page);
  expect(lobbyControls.some((control) => control.name === 'watch-games')).toBe(false);
  const actions = ['join-match', 'practice'].map((name) =>
    lobbyControls.find((control) => control.name === name)!
  );
  expect(new Set(actions.map((control) => control.bounds.x)).size).toBe(1);
  for (const [index, control] of actions.entries()) {
    expect(Math.abs(control.bounds.width - 400 * iconScale)).toBeLessThanOrEqual(1);
    expect(Math.abs(control.bounds.height - 72 * iconScale)).toBeLessThanOrEqual(1);
    if (index)
      expect(
        Math.abs(
          control.bounds.y -
            actions[index - 1].bounds.y -
            actions[index - 1].bounds.height -
            32 * iconScale
        )
      ).toBeLessThanOrEqual(1);
  }
  expect(lobbyControls.some((control) => control.name === 'lobby-chat')).toBe(false);
  await expect(canvasUi(page).getByLabel('Message', { exact: true })).toHaveCount(0);
  for (const name of ['join-match', 'practice'])
    expect(lobbyControls.find((control) => control.name === name + '-label')?.text).toBeTruthy();
  await page.screenshot({ path: info.outputPath('common-lobby-desktop.png') });
  await clickInterface(page, 'characters-open');
  await interfaceScreen(page, 'characters');
  const characterControls = await interfaceControls(page);
  const counterBadges = characterControls.filter((control) => control.name === 'gem-count');
  expect(counterBadges).toHaveLength(1);
  expect(new Set(counterBadges.map((control) => control.bounds.height)).size).toBe(1);
  expect(
    characterControls.some((control) =>
      [
        'character-title',
        'characters-owned',
        'all-characters',
        'owned-characters',
        'character-rating',
        'character-coins',
      ].includes(control.name)
    )
  ).toBe(false);
  expect(
    characterControls
      .filter((control) => /^view-(female|male)\d+$/.test(control.name))
      .map((control) => control.name)
      .sort()
  ).toEqual(['view-female1', 'view-female2']);
  const characterList = characterControls.find((control) => control.name === 'character-list')!;
  const characterBack = characterControls.find((control) => control.name === 'menu-back')!;
  // Babylon rounds the scaled edges of each control independently.
  expect(
    Math.abs(
      characterList.bounds.y - characterBack.bounds.y - characterBack.bounds.height - 16 * iconScale
    )
  ).toBeLessThanOrEqual(2);
  await expect(canvasUi(page).getByRole('button', { name: 'Settings', exact: true })).toBeHidden();
  for (const badge of counterBadges) {
    await page.mouse.click(
      badge.bounds.x + badge.bounds.width / 2,
      badge.bounds.y + badge.bounds.height / 2
    );
    await interfaceScreen(page, 'shop');
    await expect(
      canvasUi(page).getByRole('tab', { name: 'Riichi sticks', exact: true })
    ).toHaveAttribute('aria-selected', 'true');
    expect(
      (await interfaceControls(page)).some(
        (control) => control.name === 'portrait-viewer' && control.visible
      )
    ).toBe(false);
    await clickInterface(page, 'menu-back');
    await interfaceScreen(page, 'characters');
  }
  expect(await back.boundingBox()).toEqual(backPosition);
  await expect(canvasUi(page).getByRole('dialog', { name: 'Your team' })).toBeVisible();
  await expect(
    canvasUi(page).getByRole('button', { name: 'Play with AI', exact: true })
  ).toHaveCount(0);
  await page.screenshot({ path: info.outputPath('characters-desktop.png') });
  await clickInterface(page, 'view-female2');
  await clickInterface(page, 'select-female2');
  await expect.poll(() => page.evaluate(() => window.__skadiUi.state().selected)).toBe('female2');
  await clickInterface(page, 'menu-back');
  await interfaceScreen(page, 'lobby');
  await expect(canvasUi(page).getByLabel('Message', { exact: true })).toHaveCount(0);
  await expect
    .poll(
      async () =>
        (await interfaceControls(page)).find((control) => control.name === 'menu-portrait')
          ?.metadata?.characterId
    )
    .toBe('female2');
  await clickInterface(page, 'join-match');
  await expect(canvasUi(page).getByRole('button', { name: 'Cancel', exact: true })).toBeVisible();
  await expect(canvasUi(page).getByRole('button', { name: 'Join match', exact: true })).toHaveCount(
    0
  );
  await clickInterface(page, 'join-match');
  await expect(
    canvasUi(page).getByRole('button', { name: 'Join match', exact: true })
  ).toBeVisible();
  await clickInterface(page, 'menu-back');
  await interfaceScreen(page, 'home');
  await expect(
    canvasUi(page).getByRole('button', { name: 'Event lobbies', exact: true })
  ).toBeDisabled();
  await page.screenshot({ path: info.outputPath('home-no-events.png') });
  await clickInterface(page, 'ticket-SILVER');
  await interfaceScreen(page, 'SILVER');
  const ticketControls = await interfaceControls(page);
  const ticketViewer = ticketControls.find((control) => control.name === 'ticket-content')!;
  const ticketContent = ticketControls.find(
    (control) => control.name === 'ticket-content-content'
  )!;
  const ticketExtent = ticketControls.find((control) => control.name === 'ticket-content-extent')!;
  expect(ticketViewer.metadata?.contentPadding).toBe(16);
  expect(ticketContent.bounds.x - ticketViewer.bounds.x).toBeGreaterThanOrEqual(16 * iconScale - 1);
  expect(ticketExtent.bounds.width).toBeGreaterThanOrEqual(
    ticketContent.bounds.width + 32 * iconScale - 2
  );
  await expect(canvasUi(page).getByRole('dialog', { name: 'Silver lucky ticket' })).toBeVisible();
  await page.screenshot({ path: info.outputPath('tickets-desktop.png') });
  await page.keyboard.press('Escape');
  await interfaceScreen(page, 'home');
  await page.setViewportSize({ width: 390, height: 640 });
  await expect
    .poll(() =>
      canvas.evaluate((element: HTMLCanvasElement) => {
        const bounds = element.getBoundingClientRect();
        return (
          element.width === Math.round(bounds.width * devicePixelRatio) &&
          element.height === Math.round(bounds.height * devicePixelRatio)
        );
      })
    )
    .toBe(true);
  await interfaceScreen(page, 'home');
  await expect(
    canvasUi(page).getByRole('dialog', { name: 'Landscape orientation required' })
  ).toHaveCount(0);
  await expect(canvasUi(page).getByRole('button', { name: 'My team', exact: true })).toBeVisible();
  await page.screenshot({ path: info.outputPath('home-desktop-portrait.png') });
  await page.setViewportSize({ width: 844, height: 390 });
  await interfaceScreen(page, 'home');
  await page.screenshot({ path: info.outputPath('home-small-landscape.png') });
  await clickInterface(page, 'characters-open');
  await interfaceScreen(page, 'characters');
  await settledPortrait();
  await page.screenshot({ path: info.outputPath('characters-small-landscape.png') });
  await clickInterface(page, 'menu-back');
  await clickInterface(page, 'common-lobby');
  await clickInterface(page, 'practice');
  await expect(page.locator('.gameTable canvas')).toBeVisible();
  await expect(canvasUi(page).getByRole('status', { name: 'Loading…', exact: true })).toBeHidden({
    timeout: 20000,
  });
  await sameCanvas();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator('.gameTable canvas')).toBeVisible();
  await expect(canvas).toBeVisible();
  await expect(canvasUi(page).getByRole('group', { name: 'Game HUD' })).toBeVisible();
  await sameCanvas();
  await expect
    .poll(() =>
      page
        .locator('.applicationCanvas')
        .evaluate((element: HTMLCanvasElement) =>
          Math.abs(element.width / element.clientWidth - element.height / element.clientHeight)
        )
    )
    .toBeLessThan(0.01);
  await page.screenshot({ path: info.outputPath('game-desktop-portrait.png') });
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(page.locator('.gameTable canvas')).toBeVisible();
  await expect(
    canvasUi(page).getByRole('dialog', { name: 'Landscape orientation required' })
  ).toHaveCount(0);
  await sameCanvas();
  const storeModule = await skadiStoreModule(page);
  const presentationEpoch = () =>
    page.evaluate(async (modulePath) => {
      const { store } = await import(modulePath);
      return store.redux.getState().connection?.presentationEpoch ?? 0;
    }, storeModule);
  const previousEpoch = await presentationEpoch();
  const tableSceneIds = async () => [
    ...new Set(
      (await canvasUi(page).all())
        .filter((control) => control.ancestors.includes('group:Game HUD'))
        .map((control) => control.id.split(':')[0])
    ),
  ];
  const previousScene = await tableSceneIds();
  expect(previousScene).toHaveLength(1);
  const refreshQueries: string[] = [];
  page.on('request', (query) => {
    if (/\/common\.(Frey|Mimir)\//.test(query.url())) refreshQueries.push(query.url());
  });
  // Changing focus while the page stays visible preserves the current presentation.
  await page.evaluate(async () => {
    window.dispatchEvent(new Event('blur'));
    window.dispatchEvent(new Event('focus'));
    await new Promise<void>((resolve) => {
      requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
    });
  });
  expect(await presentationEpoch()).toBe(previousEpoch);
  await expect(canvasUi(page).getByRole('status', { name: 'Loading…', exact: true })).toBeHidden({
    timeout: 20000,
  });
  await sameCanvas();
  expect(await tableSceneIds()).toEqual(previousScene);
  expect(refreshQueries).toEqual([]);
  // A client abort fixture exercises scene disposal/menu return without waiting
  // for a full server session; server completion has its own integration cases.
  await page.evaluate(async (modulePath) => {
    const { store } = await import(modulePath);
    store.dispatch({
      type: 'INGRESS_MATCH_ENDED',
      payload: {
        matchId: store.redux.getState().currentMatchId,
      },
    });
  }, storeModule);
  await interfaceScreen(page, 'home');
  await expect(canvasUi(page).getByRole('button', { name: 'My team', exact: true })).toBeVisible();
  await expect(canvasUi(page).getByRole('group', { name: 'Game HUD' })).toHaveCount(0);
  await sameCanvas();
  await clickInterface(page, 'common-lobby');
  await expect(canvasUi(page).getByLabel('Message', { exact: true })).toHaveCount(0);
  await expect(
    canvasUi(page).getByRole('button', { name: 'Play with AI', exact: true })
  ).toBeVisible();
  await sameCanvas();
  await page.screenshot({ path: info.outputPath('common-lobby-after-game.png') });
});
