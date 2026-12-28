/*
 * This file is part of Pantheon.
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { test } from './utils/addon-test';
import { expect, canvasUi } from './utils/skadi-canvas';
import { clickHud } from './utils/skadi-hud';

test('SK-08: furiten belongs to the active table, not round or session results', async ({
  page,
}) => {
  await page.goto(
    new URL('/screen-preview?embedded=1&screen=game-furiten', process.env.SKADI_URL).href
  );
  await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true', {
    timeout: 30_000,
  });
  const visible = (name: string) =>
    canvasUi(page)
      .all()
      .then((items) => items.some((item) => item.name === name && item.visible));
  await expect.poll(() => visible('hud-furiten')).toBe(true);
  await page.evaluate(() => window.__skadiSceneTest.previewRoundResult('ron', false, true));
  await expect.poll(() => visible('round-results-title')).toBe(true);
  await expect.poll(() => visible('hud-furiten')).toBe(false);
  await page.evaluate(() => window.__skadiSceneTest.finishSession(false));
  await expect.poll(() => visible('hud-furiten')).toBe(false);
  await page.reload();
  await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
  await expect.poll(() => visible('hud-furiten')).toBe(true);
});

test('SK-06: call prompts highlight the offered physical discard and clear on pass', async ({
  page,
}) => {
  await page.goto(
    new URL('/screen-preview?embedded=1&screen=game-actions', process.env.SKADI_URL).href
  );
  await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true', {
    timeout: 30_000,
  });
  await page.evaluate(() => window.__skadiSceneTest.whenIdle());
  const offered = () =>
    page.evaluate(async () =>
      (await window.__skadiSceneTest.inspect()).tiles
        .filter((tile: any) => tile.offered)
        .map((tile: any) => tile.tileId)
    );
  await expect.poll(offered).toEqual([32]);
  await page.screenshot({ path: test.info().outputPath('offered-discard.png') });
  await canvasUi(page).getByRole('button', { name: 'Pass', exact: true }).click();
  await expect.poll(offered).toEqual([]);
});

test('SK-09: selecting riichi clears a no-yaku warning without changing damaten legality', async ({
  page,
}) => {
  await page.goto(
    new URL('/screen-preview?embedded=1&screen=game-table', process.env.SKADI_URL).href
  );
  await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true', {
    timeout: 30_000,
  });
  await page.evaluate(() => {
    window.__skadiSceneTest.previewWaits(false, true);
    return window.__skadiSceneTest.whenIdle();
  });
  const hover = async () => {
    const point = await page.evaluate(() =>
      window.__skadiSceneTest.pointForTile({ tileId: 76, seat: 0, zone: 'hand' })
    );
    await page.mouse.move(point.x, point.y);
  };
  const value = () =>
    canvasUi(page)
      .all()
      .then((items) => items.find((item) => item.name === 'hud-wait-preview-value-0')?.text);
  await hover();
  await expect.poll(value).toBe('No yaku');
  await clickHud(page, 'Riichi');
  await hover();
  await expect.poll(value).toBeUndefined();
  await clickHud(page, 'Riichi');
  await hover();
  await expect.poll(value).toBe('No yaku');
});

test('SK-19: Russian achievements and wait counts use translated plural-aware labels', async ({
  page,
  context,
}) => {
  await context.addCookies([{ name: 'lng', value: 'ru', url: process.env.SKADI_URL! }]);
  await page.goto(
    new URL('/screen-preview?embedded=1&screen=achievements', process.env.SKADI_URL).href
  );
  await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true', {
    timeout: 30_000,
  });
  const text = (name: string) =>
    canvasUi(page)
      .all()
      .then((items) => items.find((item) => item.name === name)?.text);
  await expect.poll(() => text('profile-played-1-name')).toContain('Сыграть 1 игру');
  await expect.poll(() => text('profile-played-1-progress')).toBe('Выполнено');
  await expect.poll(() => text('profile-wind-1-1-name')).toContain('Юг');
  await page.goto(
    new URL('/screen-preview?embedded=1&screen=game-furiten', process.env.SKADI_URL).href
  );
  await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
  await page.evaluate(() => {
    window.__skadiSceneTest.previewWaits();
    return window.__skadiSceneTest.whenIdle();
  });
  const point = await page.evaluate(() =>
    window.__skadiSceneTest.pointForTile({ tileId: 76, seat: 0, zone: 'hand' })
  );
  await page.mouse.move(point.x, point.y);
  await expect.poll(() => text('hud-wait-preview-count-0')).toMatch(/^Остал(?:ась|ось|ись) \d+$/);
});

test('SK-03: automatic meld passing hides only the call countdown, retaining turn and ron clocks', async ({
  page,
}) => {
  await page.goto(
    new URL('/screen-preview?embedded=1&screen=game-table', process.env.SKADI_URL).href
  );
  await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true', {
    timeout: 30_000,
  });
  await page.evaluate(() => window.__skadiSceneTest.whenIdle());
  await clickHud(page, 'Automatic pass of melds');
  await page.clock.install();
  await page.clock.pauseAt(new Date(Date.now() + 1000));
  const timer = () =>
    canvasUi(page)
      .all()
      .then((items) => items.some((item) => item.name === 'decision-timer' && item.visible));
  await page.evaluate(() => window.__skadiSceneTest.previewTiming('decision'));
  await page.clock.runFor(250);
  expect(await timer()).toBe(true);
  await page.evaluate(() => {
    window.__skadiSceneTest.previewTiming('decision');
    window.__skadiSceneTest.offerMelds(false);
  });
  await page.clock.runFor(900);
  expect(await timer()).toBe(false);
  await page.evaluate(() => {
    window.__skadiSceneTest.previewTiming('decision');
    window.__skadiSceneTest.offerMelds(true);
  });
  await page.clock.runFor(1600);
  expect(await timer()).toBe(true);
  expect(await canvasUi(page).getByRole('button', { name: 'Ron', exact: true }).isVisible()).toBe(
    true
  );
});

test('SK-01: settled coins and rating remain visible at tables with filler bots', async ({
  page,
}) => {
  await page.goto(
    new URL('/screen-preview?embedded=1&screen=game-results', process.env.SKADI_URL).href
  );
  await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true', {
    timeout: 30_000,
  });
  await page.evaluate(() =>
    window.__skadiSceneTest.finishSession(true, undefined, [101, -1000, -1001, -1002])
  );
  const text = (name: string) =>
    canvasUi(page)
      .all()
      .then((items) => items.find((item) => item.name === name)?.text);
  await expect.poll(() => text('session-coins-101')).toBe('Coins: +1,350');
  await expect.poll(() => text('session-rating-101')).toContain('120 (+30)');
  await expect.poll(() => text('session-rating--1000')).toContain('100 (-10)');
});

test('action buttons fill the bottom row before placing the first pair above it', async ({
  page,
}) => {
  await page.goto(
    new URL('/screen-preview?embedded=1&screen=game-actions', process.env.SKADI_URL).href
  );
  await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
  for (const count of [2, 3, 4, 5]) {
    await page.evaluate(async (total) => {
      const path = '/app/testing/sceneInspection.ts';
      const scene = (await import(path)).currentScene();
      const state = scene.state();
      state.currentRound.actions = {
        canDoRon: true,
        canDoPon: total >= 3 ? [[33, 34]] : undefined,
        canDoChi: total >= 4 ? [[24, 28]] : undefined,
        canDoDaiminkan: total >= 5,
      };
      scene.client.update(JSON.stringify(state), performance.now());
      await window.__skadiSceneTest.whenIdle();
    }, count);
    const buttons = (await canvasUi(page).all()).filter(
      (c) => ['pon', 'chi', 'ron', 'kan', 'pass'].includes(c.name) && c.visible
    );
    expect(buttons).toHaveLength(count);
    const ys = buttons.map((c) => Math.round(c.bounds.y));
    if (count <= 3) expect(new Set(ys).size).toBe(1);
    else {
      expect(ys[0]).toBe(ys[1]);
      expect(ys[0]).toBeLessThan(ys[2]);
      expect(new Set(ys.slice(2)).size).toBe(1);
      expect(buttons[0].bounds.x).toBeCloseTo(buttons[2].bounds.x, 0);
    }
  }
});

for (const width of [960, 1600]) {
  test(`SK-05: Russian waits grow left near the discard without covering controls or hand at ${width}px`, async ({
    page,
    context,
  }) => {
    await context.addCookies([{ name: 'lng', value: 'ru', url: process.env.SKADI_URL! }]);
    await page.setViewportSize({ width, height: 900 });
    await page.goto(
      new URL('/screen-preview?embedded=1&screen=game-actions', process.env.SKADI_URL).href
    );
    await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true', {
      timeout: 30000,
    });
    await page.evaluate(() => {
      window.__skadiSceneTest.previewTiming('decision');
      window.__skadiSceneTest.offerMelds(true);
      return window.__skadiSceneTest.whenIdle();
    });
    const timer = (await canvasUi(page).all()).find(
      (c) => c.name === 'hud-clock-panel' && c.visible
    )!.bounds;
    let buttons = (await canvasUi(page).all()).filter(
      (c) => ['ron', 'pon', 'chi', 'kan', 'pass'].includes(c.name) && c.visible
    );
    expect(buttons).toHaveLength(5);
    const box = (await page.locator('.applicationCanvas').boundingBox())!;
    const scale = box.width / 1280;
    expect(buttons[0].bounds.y).toBeCloseTo(buttons[1].bounds.y, 0);
    expect(new Set(buttons.slice(2).map((c) => Math.round(c.bounds.y))).size).toBe(1);
    for (const button of buttons) {
      expect(Math.abs(button.bounds.height - 56 * scale)).toBeLessThan(2);
      expect(Math.abs(button.bounds.width - 112 * scale)).toBeLessThan(2);
    }
    let smaller: { x: number; y: number; width: number; height: number } | undefined;
    for (const kokushi of [false, true]) {
      await page.evaluate((thirteen) => {
        window.__skadiSceneTest.previewWaits(thirteen, true);
        return window.__skadiSceneTest.whenIdle();
      }, kokushi);
      const point = await page.evaluate(
        (tileId) => window.__skadiSceneTest.pointForTile({ tileId, seat: 0, zone: 'hand' }),
        kokushi ? 20 : 104
      );
      await page.mouse.move(point.x, point.y);
      await expect
        .poll(
          async () =>
            (await canvasUi(page).all()).filter(
              (c) => c.name.startsWith('hud-wait-preview-count-') && c.visible
            ).length
        )
        .toBe(kokushi ? 13 : 3);
      const all = await canvasUi(page).all();
      const popup = all.find((c) => c.name === 'hud-wait-preview')!.bounds;
      const cards = all.filter((c) => c.name.startsWith('hud-wait-preview-wait-') && c.visible);
      expect(cards).toHaveLength(kokushi ? 13 : 3);
      expect(new Set(cards.map((c) => Math.round(c.bounds.y))).size).toBe(1);
      expect(popup.x).toBeGreaterThanOrEqual(box.x);
      expect(popup.x + popup.width).toBeLessThanOrEqual(box.x + box.width);
      buttons = all.filter((c) => ['riichi', 'pass'].includes(c.name) && c.visible);
      expect(buttons).toHaveLength(2);
      expect(timer.x).toBeGreaterThan(popup.x + popup.width);
      expect(timer.y).toBeGreaterThan(
        Math.max(...buttons.map((c) => c.bounds.y + c.bounds.height))
      );
      for (const button of buttons)
        expect(popup.y).toBeGreaterThan(button.bounds.y + button.bounds.height);
      const tiles = await page.evaluate(async () => {
        const path = '/app/testing/sceneInspection.ts';
        return (await import(path))
          .currentScene()
          .inspect()
          .tiles.filter((t: any) => t.zone === 'hand' && t.seat === 0 && t.visible)
          .map((t: any) => t.bounds as number[]);
      });
      for (const bounds of tiles)
        expect(popup.y + popup.height).toBeLessThan(box.y + bounds[1] * scale);
      expect(Math.abs(popup.x + popup.width - point.x)).toBeLessThan(82 * scale);
      if (kokushi) {
        expect(popup.x).toBeLessThan(smaller!.x);
        expect(popup.x + popup.width).toBeCloseTo(smaller!.x + smaller!.width, 0);
      } else smaller = popup;
      await page.screenshot({
        path: test.info().outputPath(`waits-${kokushi ? 13 : 3}-${width}.png`),
      });
    }
  });
}

test('SK-13: challenge invitations explain full-game victory and leaving before commitment', async ({
  page,
}) => {
  await page.goto(
    new URL('/screen-preview?embedded=1&screen=challenge-offer', process.env.SKADI_URL).href
  );
  await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
  const all = await canvasUi(page).all();
  expect(all.find((c) => c.name === 'challenge-win-condition')?.text).toBe(
    "Finish a tonpuusen game with more points than your new acquaintance, and they will join your team. The AI players' scores don't matter. Declining or forfeiting ends the challenge."
  );
  const message = all.find((c) => c.name === 'challenge-win-condition')!;
  const canvas = (await page.locator('.applicationCanvas').boundingBox())!;
  const scale = canvas.width / 1280;
  expect(message.bounds.width / scale).toBeCloseTo(1232 * 0.7 - 32, 0);
  expect(message.bounds.height / scale).toBeLessThan(86);
  const panel = await page.evaluate(async () => {
    const path = '/app/testing/sceneInspection.ts';
    return (await import(path))
      .currentScene()
      .inspect()
      .panels.find((p: any) => Math.abs(p.rect[2] - 1232 * 0.7) < 2);
  });
  // Native-density alignment rounds the panel and paragraph edges independently.
  expect(Math.abs(panel.rect[2] - 1232 * 0.7)).toBeLessThan(2);
  expect(Math.abs(panel.rect[3] - message.bounds.height / scale - 16)).toBeLessThan(2);
  expect(Math.abs(panel.rect[0] + panel.rect[2] / 2 - 640)).toBeLessThan(2);
  expect(Math.abs(panel.rect[1] + panel.rect[3] - 752)).toBeLessThan(2);
  await expect(
    canvasUi(page).getByRole('button', { name: 'Play challenge', exact: true })
  ).toBeVisible();
});

test('SK-12: an exhausted nickname read is visible and stale account reads cannot overwrite identity', async ({
  page,
}) => {
  await page.goto(new URL('/screen-preview?embedded=1&screen=home', process.env.SKADI_URL).href);
  await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
  const result = await page.evaluate(async () => {
    const path = '/app/testing/menuPreview.ts';
    const { menuPreview } = await import(path);
    const { model } = menuPreview('home', 'female1');
    try {
      let personId = 101;
      Object.assign(model, {
        credentials: { getPersonId: () => personId, getAuthToken: () => 'test' },
      });
      Object.assign(model, {
        api: {
          getPersonalInfo: async () => {
            throw new Error('offline');
          },
        },
      });
      await model.refreshNickname();
      const failure = model.popupErrorFor('nicknameError');
      Object.assign(model, {
        api: { getPersonalInfo: async () => ({ id: personId, title: 'Recovered nickname' }) },
      });
      await model.refreshNickname();
      const recovered = model.nickname,
        cleared = model.popupErrorFor('nicknameError');
      let finish: (value: any) => void = () => {};
      Object.assign(model, {
        api: {
          getPersonalInfo: () =>
            new Promise((resolve) => {
              finish = resolve;
            }),
        },
      });
      const pending = model.refreshNickname();
      personId = 202;
      model.nickname = 'New account';
      finish({ id: 101, title: 'Old account' });
      await pending;
      return { failure, recovered, cleared, afterSwitch: model.nickname };
    } finally {
      model.dispose();
    }
  });
  expect(result).toEqual({
    failure: 'Unable to load gaming profile. Please try again.',
    recovered: 'Recovered nickname',
    cleared: '',
    afterSwitch: 'New account',
  });
});

test('SK-16: rank has an explanation and spectator links show feedback only after copying', async ({
  page,
}) => {
  await page.goto(new URL('/screen-preview?embedded=1&screen=profile', process.env.SKADI_URL).href);
  await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
  expect((await canvasUi(page).all()).find((c) => c.name === 'profile-rank')?.text).toContain(
    'Rank:'
  );
  await page.goto(
    new URL('/screen-preview?embedded=1&screen=game-table', process.env.SKADI_URL).href
  );
  await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
  const feedback = async (message: string) =>
    page.evaluate(async (value) => {
      const path = '/app/testing/sceneInspection.ts';
      const scene = (await import(path)).currentScene();
      const state = scene.state();
      state.isAiMatch = false;
      state.watchCopyStatus = value;
      scene.client.update(JSON.stringify(state), performance.now());
    }, message);
  await feedback('');
  expect((await canvasUi(page).all()).some((c) => c.name === 'watch-link-caption')).toBe(false);
  await feedback('Watch link copied');
  await expect
    .poll(
      async () => (await canvasUi(page).all()).find((c) => c.name === 'watch-link-caption')?.text
    )
    .toBe('Watch link copied');
  await feedback('');
  expect((await canvasUi(page).all()).some((c) => c.name === 'watch-link-caption')).toBe(false);
});

for (const [language, width, dealerRule] of [
  ['en', 1280, 'Game ends when dealer is leading in last hand'],
  ['ru', 960, 'Игра заканчивается, если дилер лидирует в последней раздаче'],
  ['de', 1600, 'Das Spiel endet, wenn der Geber in der letzten Hand führt'],
] as const) {
  test(`SK-20: common-lobby rules stay compact and show authoritative values in ${language} at ${width}px`, async ({
    page,
    context,
  }) => {
    await context.addCookies([{ name: 'lng', value: language, url: process.env.SKADI_URL! }]);
    await page.setViewportSize({ width, height: 900 });
    await page.goto(new URL('/screen-preview?embedded=1&screen=lobby', process.env.SKADI_URL).href);
    await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
    const labels = await page.evaluate(async () => {
      const i18nPath = '/app/i18n.ts';
      const { i18n } = await import(i18nPath);
      const rulesPath = '/app/i18n/lobbyRules.ts';
      const { lobbyRuleRows } = await import(rulesPath);
      type RulesCanvas = HTMLCanvasElement & {
        skadiState(): { lobbyRules: object };
        skadiApply(state: object): void;
      };
      const canvas = document.querySelector<RulesCanvas>('.applicationCanvas');
      if (!canvas) throw new Error('The game canvas is not available');
      const rules = {
        title: 'Server fixture',
        startPoints: 32000,
        goalPoints: 40000,
        uma: [15000, 5000, -5000, -15000],
        oka: 10000,
        equalizeUma: false,
        excludedYaku: [],
        playAdditionalRounds: false,
        riichiGoesToWinner: true,
        atamahane: true,
        tobi: false,
        kazoeYakuman: true,
        kiriageMangan: false,
        kuitan: true,
        akadora: false,
        delayedKanDora: true,
        agariyame: true,
        stackingYakumans: true,
        nagashiMangan: false,
        yakuWithPao: ['daisangen'],
        tonpuusen: true,
      };
      const reducerPath = '/app/backend/store/reducers.ts';
      const { basicReducer } = await import(reducerPath);
      const reduced = basicReducer(
        { lobby: { current: 0, rules, usersOnline: 1, usersWaiting: 0 } } as any,
        {
          type: 'INGRESS_LOBBY_CHANGE_STATS',
          payload: { lobby: 0, usersOnline: 2, usersWaiting: 1 },
        }
      );
      if (reduced.lobby.rules.startPoints !== rules.startPoints)
        throw new Error('Stats discarded lobby rules');
      const state = canvas.skadiState();
      state.lobbyRules = lobbyRuleRows(reduced.lobby.rules);
      canvas.skadiApply(state);
      return {
        title: i18n._t('Common lobby rules'),
        back: i18n._t('Go back'),
        join: i18n._t('Join match'),
        east: i18n._t('Tonpuusen (East only)'),
        equalUma: i18n._t('Equal uma on ties'),
      };
    });
    await expect
      .poll(() =>
        page
          .locator('.applicationCanvas')
          .evaluate(
            (canvas: any) =>
              canvas.skadiControls().find((c: any) => c.name === 'lobby-rules-icon')?.asset
          )
      )
      .toBe('replay/rounds.svg');
    const actions = await canvasUi(page).all();
    const button = actions.find((c) => c.name === 'lobby-rules')!.bounds;
    for (const action of ['join-match', 'practice']) {
      expect(
        Math.abs(button.height - actions.find((c) => c.name === action)!.bounds.height)
      ).toBeLessThan(2);
    }
    const icon = actions.find((c) => c.name === 'lobby-rules-icon')!.bounds;
    const buttonLabel = actions.find((c) => c.name === 'lobby-rules-label')!.bounds;
    expect(Math.abs(icon.y + icon.height / 2 - button.y - button.height / 2)).toBeLessThan(2);
    expect(icon.x).toBeGreaterThan(button.x);
    expect(icon.x + icon.width).toBeLessThan(buttonLabel.x);
    expect(buttonLabel.x + buttonLabel.width).toBeLessThan(button.x + button.width);
    await page.screenshot({
      path: test.info().outputPath(`lobby-rules-button-${language}-${width}.png`),
    });
    await canvasUi(page).getByRole('button', { name: labels.title, exact: true }).click();
    const controls = await canvasUi(page).all();
    expect(controls.find((c) => c.name === 'lobby-rules-title')?.text).toBe(labels.title);
    expect(controls.find((c) => c.name === 'lobby-rule-value-0')?.text).toBe(labels.east);
    expect(controls.find((c) => c.name === 'lobby-rule-value-1')?.text).toBe(
      new Intl.NumberFormat(language).format(32000)
    );
    expect(controls.find((c) => c.name === 'lobby-rule-value-2')?.text).toBe(
      new Intl.NumberFormat(language).format(40000)
    );
    expect(
      controls.filter((c) => c.name.startsWith('lobby-rule-value-') && c.visible)
    ).toHaveLength(23);
    expect(controls.find((c) => c.name === 'lobby-rule-label-5')?.text).toBe(labels.equalUma);
    expect(controls.find((c) => c.name === 'lobby-rule-label-15')?.text).toBe(dealerRule);
    expect(controls.find((c) => c.name === 'lobby-rule-value-5')?.text).toBe('—');
    expect(controls.find((c) => c.name === 'lobby-rule-value-6')?.text).toBe('✓');
    expect(controls.find((c) => c.name === 'lobby-rule-value-22')?.text).toBe('✓');
    const dialog = controls.find((c) => c.name === 'lobby-rules-dialog')!.bounds;
    const box = (await page.locator('.applicationCanvas').boundingBox())!;
    const scale = box.width / 1280;
    expect(dialog.height).toBeLessThan(720 * scale);
    expect(Math.abs(dialog.y + dialog.height / 2 - box.y - box.height / 2)).toBeLessThan(2);
    for (let i = 0; i < 23; i++) {
      const label = controls.find((c) => c.name === `lobby-rule-label-${i}`)!;
      const value = controls.find((c) => c.name === `lobby-rule-value-${i}`)!;
      expect(Math.abs(label.bounds.y - value.bounds.y)).toBeLessThan(2);
      expect(label.bounds.x + label.bounds.width).toBeLessThan(value.bounds.x);
      expect(value.bounds.x + value.bounds.width).toBeLessThan(dialog.x + dialog.width);
      expect(value.bounds.y + value.bounds.height).toBeLessThan(dialog.y + dialog.height);
    }
    const last = controls.find((c) => c.name === 'lobby-rules-length-description')!.bounds;
    expect(Math.abs(dialog.y + dialog.height - last.y - last.height - 24 * scale)).toBeLessThan(2);
    const colors = await page.locator('.applicationCanvas').evaluate((canvas: any) =>
      canvas
        .skadiControls()
        .filter((c: any) => c.name.startsWith('lobby-rule-value-'))
        .map((c: any) => c.color)
    );
    expect(colors).toEqual(Array(23).fill('#F1D39B'));
    await page.screenshot({ path: test.info().outputPath(`lobby-rules-${language}-${width}.png`) });
    await canvasUi(page).getByRole('button', { name: labels.back, exact: true }).click();
    await expect(
      canvasUi(page).getByRole('button', { name: labels.join, exact: true })
    ).toBeVisible();
  });
}

test('BACKLOG-01: cancellation and spectator links remain separate controls', async ({ page }) => {
  await page.goto(
    new URL('/screen-preview?embedded=1&screen=game-table', process.env.SKADI_URL).href
  );
  await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
  const apply = (canCancel: boolean) =>
    page.evaluate(async (allowed) => {
      const path = '/app/testing/sceneInspection.ts';
      const scene = (await import(path)).currentScene();
      const state = scene.state();
      state.isAiMatch = false;
      state.canCancelMatch = allowed;
      scene.client.update(JSON.stringify(state), performance.now());
    }, canCancel);
  await apply(true);
  const controls = await canvasUi(page).all();
  const exit = controls.find((c) => c.name === 'ai-exit-icon')!.bounds;
  const watch = controls.find((c) => c.name === 'copy-watch-link')!.bounds;
  expect(exit.x + exit.width).toBeLessThan(watch.x);
  await apply(false);
  expect((await canvasUi(page).all()).some((c) => c.name === 'ai-exit-icon' && c.visible)).toBe(
    false
  );
});
