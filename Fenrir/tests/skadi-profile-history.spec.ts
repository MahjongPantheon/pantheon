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

import { readFileSync } from 'node:fs';
import { test } from './utils/addon-test';
import {
  authUi,
  chooseLogin,
  createReturningSkadiAccounts as createTestAccounts,
} from './utils/skadi-auth';
import { canvasUi, expect } from './utils/skadi-canvas';
import { clickInterface, interfaceScreen } from './utils/skadi-interface';
import { GamingProfile } from '../../Common/tsclients/proto/mimir.pb';

test.use({ timezoneId: 'UTC', reducedMotion: 'reduce', viewport: { width: 1280, height: 800 } });

test('profile history shows only the latest twenty games, preserves tab scroll and opens their replays', async ({
  page,
  context,
  request,
}, info) => {
  test.setTimeout(90_000);
  const [person] = await createTestAccounts(request, 1);
  const id = (number: number) => `00000000-0000-4000-8000-${String(number).padStart(12, '0')}`;
  const placements = Array.from({ length: 35 }, (_, index) => ({
    matchId: id(index + 1),
    number: index + 1,
    place: (index % 4) + 1,
    score: (index + 1) * 100,
    finishedAt: new Date(Date.UTC(2026, 11, 1, index)).toISOString(),
  }));
  let profile = GamingProfile.initialize({
    rating: { personId: person.id, rank: 'ADVANCED', rating: 600 },
    rankMin: 300,
    rankMax: 900,
    matches: 35,
    placements: [
      ...placements.filter((game) => game.number % 2),
      ...placements.filter((game) => !(game.number % 2)),
    ],
  });
  await page.route('**/common.Mimir/GetGamingProfile', (route) =>
    route.fulfill({
      contentType: 'application/protobuf',
      body: Buffer.from(GamingProfile.encode(profile)),
    })
  );
  const replay = readFileSync(
    new URL('../../Common/replay/testdata/usual.json', import.meta.url),
    'utf8'
  );
  const downloads: string[] = [];
  const { ver, ref, name: playerNames, rule, log, sc } = JSON.parse(replay);
  const compatible = JSON.stringify({ ver, ref, name: playerNames, rule, log, sc });
  const unavailable = new Set<string>();
  await context.route('**/replays/*.json', async (route) => {
    downloads.push(route.request().url());
    if (unavailable.has(new URL(route.request().url()).pathname)) {
      await route.fulfill({ status: 404 });
      return;
    }
    await route.fulfill({
      contentType: 'application/json',
      body: route.request().url().endsWith('.tenhou6.json') ? compatible : replay,
    });
  });
  await page.goto(process.env.SKADI_URL!);
  await chooseLogin(page);
  await authUi(page).getByLabel('Email', { exact: true }).fill(person.email);
  await authUi(page).getByLabel('Password', { exact: true }).fill(person.password);
  await authUi(page).getByRole('button', { name: 'Log in', exact: true }).click();
  await interfaceScreen(page, 'home');
  await clickInterface(page, 'player-nickname');
  await interfaceScreen(page, 'profile');
  const ui = canvasUi(page);
  const history = ui.getByRole('tab', { name: 'Game history', exact: true });
  await expect(ui.getByRole('tab')).toHaveCount(3);
  expect(downloads).toEqual([]);
  await ui.getByRole('tab', { name: 'Games', exact: true }).press('End');
  await expect(history).toBeFocused();
  await expect(history).toHaveAttribute('aria-selected', 'true');
  const rows = async () =>
    (await ui.all()).filter(
      (control) => control.role === 'row' && control.name.startsWith('profile-history-game-')
    );
  await expect
    .poll(async () => (await rows()).map((row) => row.name))
    .toEqual(Array.from({ length: 20 }, (_, index) => `profile-history-game-${id(35 - index)}`));
  await expect(ui.getByRole('button', { name: 'Open replay', exact: true })).toHaveCount(20);
  await expect(ui.getByRole('button', { name: 'Tenhou6 JSON', exact: true })).toHaveCount(20);
  const date = new Intl.DateTimeFormat('en', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'UTC',
  }).format(new Date(placements[34].finishedAt));
  const newest = ui.getByRole('row', { name: date, exact: true });
  const players = [
    ['TPlayer1', '38,200'],
    ['プレーヤー2', '14,700'],
    ['プレーヤー3', '22,900'],
    ['プレーヤー4', '24,200'],
  ];
  for (const [name, score] of players) {
    await expect(newest.getByText(name, { exact: true })).toBeVisible();
    await expect(newest.getByText(score, { exact: true })).toBeVisible();
  }
  await expect(newest.getByText(/^Game \d+/)).toBeHidden();
  await expect(newest.getByText(date, { exact: true })).toBeVisible();
  for (const width of [1280, 640]) {
    await page.setViewportSize({ width, height: width === 1280 ? 800 : 420 });
    await page.evaluate(() => window.__skadiUi.frame());
    const row = await newest.boundingBox();
    const button = await newest
      .getByRole('button', { name: 'Open replay', exact: true })
      .boundingBox();
    expect(button.x).toBeGreaterThan(row.x);
    expect(button.x + button.width).toBeLessThan(row.x + row.width);
    const json = await newest
      .getByRole('button', { name: 'Tenhou6 JSON', exact: true })
      .boundingBox();
    expect(json.x).toBeGreaterThanOrEqual(button.x + button.width);
    expect(json.x + json.width).toBeLessThan(row.x + row.width);
    const dateBounds = await newest.getByText(date, { exact: true }).boundingBox();
    let previous = -Infinity;
    for (const [name, score] of players) {
      const heading = await newest.getByText(name, { exact: true }).boundingBox();
      const points = await newest.getByText(score, { exact: true }).boundingBox();
      expect(heading.x).toBeGreaterThan(previous);
      expect(heading.x + heading.width / 2).toBeCloseTo(points.x + points.width / 2, 0);
      expect(dateBounds.y + dateBounds.height).toBeLessThan(heading.y);
      expect(heading.y + heading.height).toBeLessThan(points.y);
      previous = heading.x;
    }
    await page.screenshot({ path: info.outputPath(`profile-history-${width}.png`) });
  }
  const scroll = ui.getByRole('scrollbar', { name: 'Game history', exact: true });
  await scroll.press('End');
  await page.evaluate(() => window.__skadiUi.frame());
  const offset = (await scroll.snapshot()).value;
  expect(Number(offset)).toBeGreaterThan(0);
  await ui.getByRole('tab', { name: 'Achievements', exact: true }).click();
  await history.click();
  await expect.poll(async () => (await scroll.snapshot())?.value).toBe(offset);
  await scroll.press('Home');
  await expect.poll(() => downloads.length).toBe(20);
  expect(downloads.map((url) => new URL(url).pathname).sort()).toEqual(
    Array.from({ length: 20 }, (_, index) => `/replays/${id(16 + index)}.json`).sort()
  );
  const originalCanvas = await page.locator('.applicationCanvas').elementHandle();
  const timeOrigin = await page.evaluate(() => performance.timeOrigin);
  const pages = context.pages().length;
  await newest.getByRole('button', { name: 'Open replay', exact: true }).click();
  await expect(page).toHaveURL(new URL(`/replay/${id(35)}`, process.env.SKADI_URL).href);
  const next = ui.getByRole('button', { name: 'Next turn', exact: true });
  await expect(next).toBeEnabled({ timeout: 30_000 });
  await next.click();
  const replayPosition = () =>
    page.evaluate(
      () =>
        (
          window as unknown as { __skadiReplay: { state(): { cursor: number } } }
        ).__skadiReplay.state().cursor
    );
  const cursor = await replayPosition();
  await ui.getByRole('button', { name: 'Settings', exact: true }).click();
  await expect(ui.getByRole('dialog', { name: 'Game settings', exact: true })).toBeVisible();
  await page.evaluate(() => window.history.back());
  await expect(ui.getByRole('dialog', { name: 'Game settings', exact: true })).toBeHidden();
  expect(await replayPosition()).toBe(cursor);
  expect(context.pages()).toHaveLength(pages);
  expect(await page.evaluate(() => performance.timeOrigin)).toBe(timeOrigin);
  expect(
    await originalCanvas.evaluate(
      (canvas) => canvas === document.querySelector('.applicationCanvas')
    )
  ).toBe(true);
  expect(downloads).toHaveLength(21);
  expect(downloads.at(-1)).toBe(new URL(`/replays/${id(35)}.json`, process.env.SKADI_URL).href);
  await page.evaluate(() => window.history.back());
  await expect(page).toHaveURL(process.env.SKADI_URL!);
  await expect(history).toHaveAttribute('aria-selected', 'true');
  await page.evaluate(() => window.history.forward());
  await expect(page).toHaveURL(new URL(`/replay/${id(35)}`, process.env.SKADI_URL).href);
  await expect(next).toBeEnabled({ timeout: 30_000 });
  await ui.getByRole('button', { name: 'Exit replay', exact: true }).click();
  await expect(page).toHaveURL(process.env.SKADI_URL!);
  await expect(history).toHaveAttribute('aria-selected', 'true');
  expect(await page.evaluate(() => performance.timeOrigin)).toBe(timeOrigin);

  const [jsonWindow] = await Promise.all([
    context.waitForEvent('page'),
    newest.getByRole('button', { name: 'Tenhou6 JSON', exact: true }).click(),
  ]);
  await expect(jsonWindow).toHaveURL(new RegExp(`/replays/${id(35)}[.]tenhou6[.]json$`));
  expect(new URL(jsonWindow.url()).hostname).toBe(new URL(process.env.NJORD_URL!).hostname);
  const exported = JSON.parse(await jsonWindow.locator('pre').innerText());
  expect(Object.keys(exported).sort()).toEqual(['log', 'name', 'ref', 'rule', 'sc', 'ver']);
  expect(exported.log).toEqual(JSON.parse(replay).log);
  expect(await jsonWindow.evaluate(() => window.opener)).toBeNull();
  await jsonWindow.close();
  await expect(history).toHaveAttribute('aria-selected', 'true');

  // A short history renders only its real, available games, with no filler cards.
  unavailable.add(`/replays/${id(1)}.json`);
  profile = GamingProfile.initialize({
    ...profile,
    placements: [placements[16], placements[15], placements[0], { ...placements[0], matchId: '' }],
    matches: 3,
  });
  await clickInterface(page, 'menu-back');
  await interfaceScreen(page, 'home');
  await clickInterface(page, 'player-nickname');
  await interfaceScreen(page, 'profile');
  await history.click();
  await expect
    .poll(async () => (await rows()).map((row) => row.name))
    .toEqual([`profile-history-game-${id(17)}`, `profile-history-game-${id(16)}`]);
  await expect(ui.getByRole('button', { name: 'Open replay', exact: true })).toHaveCount(2);
  await expect(ui.getByText('Game unavailable', { exact: true })).toBeHidden();

  profile = GamingProfile.initialize({ ...profile, placements: [], matches: 0 });
  await clickInterface(page, 'menu-back');
  await interfaceScreen(page, 'home');
  await clickInterface(page, 'player-nickname');
  await interfaceScreen(page, 'profile');
  await history.click();
  await expect(
    ui.getByText('Your first completed game at Little Sparrow will appear here.', { exact: true })
  ).toBeVisible();
  await expect(ui.getByRole('button', { name: 'Open replay', exact: true })).toHaveCount(0);
  await expect(ui.getByRole('button', { name: 'Tenhou6 JSON', exact: true })).toHaveCount(0);
});

test('same-tab replay loading handles failure, cancelled preparation and own-game priority', async ({
  page,
  request,
}) => {
  test.setTimeout(120_000);
  const [person] = await createTestAccounts(request, 1);
  const id = '00000000-0000-4000-8000-000000000001';
  const replayUrl = new URL(`/replay/${id}`, process.env.SKADI_URL).href;
  const game = readFileSync(
    new URL('../../Common/replay/testdata/usual.json', import.meta.url),
    'utf8'
  );
  await page.route('**/common.Mimir/GetGamingProfile', (route) =>
    route.fulfill({
      contentType: 'application/protobuf',
      body: Buffer.from(
        GamingProfile.encode(
          GamingProfile.initialize({
            matches: 1,
            placements: [
              {
                matchId: id,
                number: 1,
                place: 1,
                score: 25000,
                finishedAt: new Date().toISOString(),
              },
            ],
          })
        )
      ),
    })
  );
  let unavailable = false;
  let servicesUrl = '';
  page.on('request', (resourceRequest) => {
    if (/\/app\/gui\/services(?:\.ts)?$/.test(new URL(resourceRequest.url()).pathname))
      servicesUrl = resourceRequest.url();
  });
  await page.route('**/replays/*.json', (route) =>
    unavailable
      ? route.fulfill({ status: 404 })
      : route.fulfill({ contentType: 'application/json', body: game })
  );
  await page.goto(process.env.SKADI_URL!);
  await chooseLogin(page);
  await authUi(page).getByLabel('Email', { exact: true }).fill(person.email);
  await authUi(page).getByLabel('Password', { exact: true }).fill(person.password);
  await authUi(page).getByRole('button', { name: 'Log in', exact: true }).click();
  await interfaceScreen(page, 'home');
  await clickInterface(page, 'player-nickname');
  const ui = canvasUi(page);
  const historyTab = ui.getByRole('tab', { name: 'Game history', exact: true });
  await historyTab.click();
  const open = ui.getByRole('button', { name: 'Open replay', exact: true });
  await expect(open).toBeEnabled({ timeout: 30_000 });
  const timeOrigin = await page.evaluate(() => performance.timeOrigin);
  unavailable = true;
  await open.click();
  await expect(
    ui.getByText('Unable to load replay. Check the URL and cross-origin access.', { exact: true })
  ).toBeVisible();
  unavailable = false;
  await ui.getByRole('button', { name: 'Retry', exact: true }).click();
  const next = ui.getByRole('button', { name: 'Next turn', exact: true });
  await expect(next).toBeEnabled({ timeout: 30_000 });
  await ui.getByRole('button', { name: 'Exit replay', exact: true }).click();
  await expect(historyTab).toHaveAttribute('aria-selected', 'true');

  const holdPreparation = () =>
    page.evaluate(() => {
      const load = document.fonts.load.bind(document.fonts);
      const pending = new Promise<void>((resolve) => {
        Object.assign(window, { releaseReplayPreparation: resolve });
      });
      Object.assign(window, { replayPreparationHeld: false });
      document.fonts.load = async (font, text) => {
        const fonts = await load(font, text);
        if (font === '55px "Alice Regular"') {
          document.fonts.load = load;
          Object.assign(window, { replayPreparationHeld: true });
          await pending;
        }
        return fonts;
      };
    });
  const prepared = () =>
    page.evaluate(
      () => (window as unknown as { replayPreparationHeld: boolean }).replayPreparationHeld
    );
  const release = () =>
    page.evaluate(async () => {
      (window as unknown as { releaseReplayPreparation(): void }).releaseReplayPreparation();
      await Promise.resolve();
    });
  const noReplay = () =>
    page.evaluate(() =>
      (window as unknown as { __skadiReplay: { state(): unknown } }).__skadiReplay.state()
    );
  await holdPreparation();
  await open.click();
  await expect.poll(prepared).toBe(true);
  await page.evaluate(() => window.history.back());
  await expect(historyTab).toHaveAttribute('aria-selected', 'true');
  await release();
  await expect.poll(noReplay).toBeNull();
  await expect(historyTab).toHaveAttribute('aria-selected', 'true');

  await holdPreparation();
  await open.click();
  await expect.poll(prepared).toBe(true);
  await page.evaluate(
    async ({ path, personId }) => {
      const { store } = await import(path);
      const state = store.redux.getState();
      store.dispatch({
        type: 'REPLAY_STATE',
        payload: {
          ...state,
          currentMatchId: 'own-live-game',
          currentRound: {
            ...state.currentRound,
            playerIndex: 0,
            tableState: { ...state.currentRound.tableState, players: [personId, -2, -3, -4] },
          },
        },
      });
    },
    { path: servicesUrl, personId: person.id }
  );
  await expect(page).toHaveURL(process.env.SKADI_URL!);
  await release();
  await expect.poll(noReplay).toBeNull();
  const ownState = () =>
    page
      .locator('.applicationCanvas')
      .evaluate(
        (canvas) =>
          (canvas as HTMLCanvasElement & { skadiState(): { currentMatchId: string } }).skadiState()
            .currentMatchId
      );
  await expect.poll(ownState).toBe('own-live-game');
  // Completed results remain available when opening and leaving their own replay.
  await page.evaluate(
    async ({ path, personId, replayUrl: link }) => {
      const { store } = await import(path);
      const state = store.redux.getState();
      const players = [personId, -2, -3, -4];
      store.dispatch({
        type: 'REPLAY_STATE',
        payload: {
          ...state,
          currentGame: {
            ...state.currentGame,
            greeting: undefined,
            sessionResult: {
              players,
              scores: Object.fromEntries(players.map((player) => [player, 25000])),
              replayLink: link,
            },
          },
        },
      });
    },
    { path: servicesUrl, personId: person.id, replayUrl }
  );
  await expect(open).toBeEnabled({ timeout: 30_000 });
  await open.click();
  await expect(page).toHaveURL(replayUrl);
  await expect(next).toBeEnabled({ timeout: 30_000 });
  await ui.getByRole('button', { name: 'Exit replay', exact: true }).click();
  await expect(ui.getByRole('dialog', { name: 'Game results', exact: true })).toBeVisible();
  expect(await page.evaluate(() => performance.timeOrigin)).toBe(timeOrigin);
});
