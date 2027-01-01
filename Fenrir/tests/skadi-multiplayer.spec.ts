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
import { test, addonContext } from './utils/addon-test';
import { clickHud, hudControls, skadiStoreModule } from './utils/skadi-hud';
import { assertDrawSequence } from './utils/skadi-animation';
import { observeSkadiSocket } from './utils/skadi-socket';
import { replayIdle } from './utils/skadi-replay';
import { advanceSkadiTime, pauseSkadiTime } from './utils/skadi-clock';
import type { PoolBotProfile } from '../../Common/botPool';
import type { ReplayGame } from '../../Common/replay/model';
import type {
  OnlineAccount,
  OnlineRating,
  OnlineRatingChange,
} from '../../Common/tsclients/proto/frey.pb';
import {
  table,
  status,
  idle,
  inspect,
  play,
  discard,
  answerOthers,
  assertRivers,
} from './utils/skadi-multiplayer';

test.skip(
  !process.env.NJORD_MULTIPLAYER_URL,
  'Run with the isolated Njord multiplayer fixture (see Skadi README).'
);

const standardTiming = { turnMs: 5000, reserveMs: 20_000, roundResultsMs: 5000 };

test('passed Ron shows private temporary Furiten until the next own draw', async ({
  browser,
  request,
}) => {
  test.setTimeout(120_000);
  const game = await table(browser, request, 'ron-priority', 'temporary-furiten-2026');
  try {
    const dealer = game.pages[0];
    const winner = game.pages[3];
    const badge = canvasUi(winner).getByRole('status', { name: 'Furiten', exact: true });
    const firstDraw = (await status(dealer)).request as ActionEgressTileTaken;
    await discard(dealer, firstDraw.status.takenTile);
    await idle(winner);
    await expect(canvasUi(winner).getByRole('button', { name: 'Ron', exact: true })).toBeVisible();
    await expect(badge).toBeHidden();
    await clickHud(winner, 'Pass');
    await expect.poll(async () => (await status(winner)).state.currentRound.isFuriten).toBe(true);
    await expect(badge).toBeVisible();
    await winner.screenshot({ path: test.info().outputPath('passed-ron.png') });
    for (const other of game.pages.slice(0, 3)) {
      expect((await status(other)).state.currentRound.isFuriten).toBe(false);
    }
    await answerOthers(game.pages, 3);
    await winner.reload();
    await winner.waitForFunction(() => !!window.__skadiMultiplayer);
    await idle(winner);
    await expect(badge).toBeVisible();
    for (const seat of [1, 2]) {
      const actor = game.pages[seat];
      await expect.poll(async () => (await status(actor)).request?.type).toBe('egress_tileTaken');
      const draw = (await status(actor)).request as ActionEgressTileTaken;
      await discard(actor, draw.status.takenTile);
      await answerOthers(game.pages, seat);
    }
    await expect.poll(async () => (await status(winner)).state.currentRound.isFuriten).toBe(false);
    await idle(winner);
    await expect(badge).toBeHidden();
    expect(game.errors).toEqual([]);
  } finally {
    await game.close();
  }
});

test('Furiten from a no-yaku discard blocks the other winning wait until the next draw', async ({
  browser,
  request,
}) => {
  test.setTimeout(120_000);
  const game = await table(browser, request, 'furiten-no-yaku');
  try {
    const [east, south, west] = game.pages;
    const ui = canvasUi(west);
    const badge = ui.getByRole('status', { name: 'Furiten', exact: true });
    const ron = ui.getByRole('button', { name: 'Ron', exact: true });
    await discard(east, (await status(east)).snapshot!.hand.at(-1)!);
    await answerOthers(game.pages, 0);
    await expect.poll(async () => (await status(south)).request?.type).toBe('egress_tileTaken');
    await idle(west);
    await expect(badge).toBeVisible();
    await expect(ron).toBeHidden();
    expect((await status(south)).state.currentRound.isFuriten).toBe(false);

    const draw = (await status(south)).request as ActionEgressTileTaken;
    await discard(south, draw.status.takenTile);
    await idle(west);
    await expect(ui.getByRole('button', { name: 'Chi', exact: true })).toBeVisible();
    await expect(badge).toBeVisible();
    await expect(ron).toBeHidden();
    await clickHud(west, 'Pass');
    await answerOthers(game.pages, 2);
    await expect.poll(async () => (await status(west)).request?.type).toBe('egress_tileTaken');
    await idle(west);
    await expect(badge).toBeHidden();
    await expect(ui.getByRole('button', { name: 'Tsumo', exact: true })).toBeVisible();
    expect(game.errors).toEqual([]);
  } finally {
    await game.close();
  }
});

test('POOL-001: a lone common-lobby player receives ranked pool profiles and keeps them after reloading', async ({
  browser,
  request,
}) => {
  test.setTimeout(110000);
  const server = process.env.NJORD_MULTIPLAYER_URL!;
  const player = 100000000 + Math.floor(Math.random() * 1000000);
  const context = await addonContext(browser, { viewport: { width: 960, height: 720 } });
  const page = await context.newPage();
  let matchId: string | undefined;
  try {
    const params = new URLSearchParams({ server, player: String(player), lobby: '0' });
    await page.goto(`${process.env.SKADI_URL}/__multiplayer-tests__?${params}`);
    await page.waitForFunction(() => !!window.__skadiMultiplayer);
    await expect(page.locator('#skadi-bootstrap')).toHaveCount(0);
    await expect
      .poll(async () => (await status(page)).events.some((event) => event.name === 'lobbyEntered'))
      .toBe(true);
    const began = Date.now();
    await page.getByRole('button', { name: 'Join match', exact: true }).click();
    await expect
      .poll(async () => (await status(page)).state.currentMatchId, {
        timeout: 75000,
        intervals: [250],
      })
      .toBeTruthy();
    expect(Date.now() - began).toBeGreaterThanOrEqual(29500);
    await expect.poll(async () => !!(await status(page)).snapshot, { timeout: 15000 }).toBe(true);
    await idle(page);
    const current = await status(page);
    matchId = current.state.currentMatchId;
    expect(current.state.isAiMatch).toBe(false);
    expect(current.state.currentBotPlayers).toHaveLength(3);
    const bots = current.state.currentBotPlayers!.map((id) => current.state.playersDataCache[id]);
    for (const bot of bots) {
      expect(bot.onlineRating).toBeDefined();
      expect(bot.characterId).not.toBe('charbot');
      if (bot.title === 'NoName') expect(bot.characterId).toBe('female1');
      await expect(canvasUi(page).getByText(bot.title, { exact: true })).toBeVisible();
    }
    await page
      .locator('.applicationCanvas')
      .screenshot({ path: test.info().outputPath('pool-bot-table.png') });
    await page.reload();
    await page.waitForFunction(() => !!window.__skadiMultiplayer);
    await expect
      .poll(async () => (await status(page)).state.currentMatchId, { timeout: 20000 })
      .toBe(matchId);
    await idle(page);
    expect((await status(page)).state.currentBotPlayers).toHaveLength(3);
    for (const [index, bot] of bots.entries()) {
      const restored = (await status(page)).state.playersDataCache[
        current.state.currentBotPlayers![index]
      ];
      expect(restored.title).toBe(bot.title);
      expect(restored.characterId).toBe(bot.characterId);
      await expect(canvasUi(page).getByText(bot.title, { exact: true })).toBeVisible();
    }
  } finally {
    if (matchId) await request.post(`${server}/close`, { data: { matchId } });
    await context.close();
  }
});

test('POOL-002: a full bot-pool session persists human rewards and returns virtual bot rewards through Mimir and Frey', async ({
  request,
}) => {
  test.setTimeout(180000);
  const [person] = await createTestAccounts(request, 1);
  const completed = await request.post(`${process.env.NJORD_MULTIPLAYER_URL}/completePoolRanked`, {
    data: { player: person.id },
    timeout: 150000,
  });
  await expect(completed).toBeOK();
  const result = (await completed.json()) as {
    matchId: string;
    scores: Record<number, number>;
    ratingChanges: OnlineRatingChange[];
    poolBots: PoolBotProfile[];
  };
  expect(result.ratingChanges).toHaveLength(4);
  const replayResponse = await request.get(
    new URL(`/replays/${result.matchId}.json`, process.env.SKADI_URL).href
  );
  await expect(replayResponse).toBeOK();
  const replay = (await replayResponse.json()).pantheon as ReplayGame;
  for (const bot of result.poolBots) {
    expect(replay.players.find((player) => player.id === bot.id)).toMatchObject({
      name: bot.name,
      characterId: bot.characterId,
      onlineRating: { personId: bot.id, rank: bot.rank, rating: bot.rating },
    });
  }
  const human = result.ratingChanges.find((change) => change.personId === person.id)!;
  for (const change of result.ratingChanges) {
    const bot = result.poolBots.find((profile) => profile.id === change.personId);
    const before = bot?.rating ?? 0;
    const rank = bot?.rank ?? 'NOVICE';
    const bonuses = {
      NOVICE: [15, 5, 0, -10],
      ROOKIE: [15, 5, 0, -10],
      ADVANCED: [15, 5, -5, -15],
      EXPERT: [15, 5, -10, -20],
      MASTER: [15, 0, -10, -30],
      GRANDMASTER: [15, 0, -15, -40],
    };
    const delta = (result.scores[change.personId] - 25000) / 1000 + bonuses[rank][change.place - 1];
    const floor = rank === 'NOVICE' ? before : rank === 'ROOKIE' ? Math.min(before, 300) : 300;
    expect(change.before).toBe(before);
    expect(change.after).toBe(Math.max(floor, before + delta));
    expect(change.rankAfter).toBeTruthy();
    const coins = bot?.coins ?? 3000;
    expect(change.coinsBefore).toBe(coins);
    expect(change.coinsAfter).toBe(
      Math.max(
        0,
        coins +
          Math.trunc((result.scores[change.personId] - 25000) / 100) * 5 +
          (change.place === 1 ? 500 : 0)
      )
    );
  }
  const authorization = await request.post(`${process.env.FREY_URL}/v2/common.Frey/Authorize`, {
    data: { email: person.email, password: person.password },
  });
  await expect(authorization).toBeOK();
  const credentials = await authorization.json();
  const headers = {
    'X-Current-Person-Id': String(person.id),
    'X-Auth-Token': credentials.authToken,
  };
  const accountResponse = await request.post(
    `${process.env.FREY_URL}/v2/common.Frey/GetOnlineAccount`,
    { headers, data: {} }
  );
  await expect(accountResponse).toBeOK();
  expect((await accountResponse.json()).coins ?? 0).toBe(human.coinsAfter);
  const profileResponse = await request.post(
    `${process.env.MIMIR_URL}/v2/common.Mimir/GetGamingProfile`,
    { headers, data: {} }
  );
  await expect(profileResponse).toBeOK();
  const profile = await profileResponse.json();
  expect(profile.matches).toBe(1);
  expect(profile.rating.rating ?? 0).toBe(human.after);
});

test('sticker picker sends to all players and shows a timed reaction beside the sender avatar', async ({
  browser,
  request,
}) => {
  test.setTimeout(90_000);
  const game = await table(browser, request, undefined, 'stickers', false, {
    turnMs: 120_000,
    roundResultsMs: 120_000,
  });
  try {
    const page = game.pages[0];
    await page.bringToFront();
    const closedToggle = await canvasUi(page)
      .getByRole('button', { name: 'Stickers', exact: true })
      .boundingBox();
    await canvasUi(page).getByRole('button', { name: 'Stickers', exact: true }).click();
    const ui = canvasUi(page);
    const count = await page.locator('.applicationCanvas').evaluate(async (element) => {
      const path = '/@fs/var/www/html/Common/stickers.ts';
      const { availableStickers } = await import(path);
      return availableStickers(
        (
          element as HTMLCanvasElement & {
            skadiState(): { stickerAccess: { characterId: string; bondUnlocked: boolean } };
          }
        ).skadiState().stickerAccess
      ).length;
    });
    const panelWidth = (await ui.all()).find((c) => c.name === 'sticker-picker-list')!.bounds.width;
    await expect
      .poll(async () =>
        Math.abs(
          (await ui.getByRole('button', { name: 'Stickers', exact: true }).boundingBox()).x -
            (closedToggle.x - panelWidth)
        )
      )
      .toBeLessThan(1);
    const picker = () => page.evaluate(() => window.__skadiMultiplayer.stickerPicker());
    const viewer = (await ui.all()).find((control) => control.name === 'sticker-picker-list')!;
    await expect.poll(async () => (await picker())?.images.length).toBe(count);
    expect(await picker()).toMatchObject({
      itemSize: 48,
      selected: false,
      bordered: false,
      fullRedraw: true,
    });
    expect((await picker())!.height).toBeLessThanOrEqual(240);
    expect(
      (await ui.all()).some(
        (control) =>
          control.name === 'sticker-picker-title' || control.name === 'sticker-picker-close'
      )
    ).toBe(false);
    await page.mouse.move(
      viewer.bounds.x + viewer.bounds.width / 2,
      viewer.bounds.y + viewer.bounds.height / 2
    );
    await page.mouse.wheel(0, 100);
    await page.evaluate(() => window.__skadiUi.frame());
    expect((await picker())?.scroll).toBe(0);
    expect((await picker())!.images).toHaveLength(count);
    const choices = (await ui.getByRole('button', { name: /^Send sticker:/ }).all()).filter(
      (control) => control.inViewport
    );
    expect(choices).toHaveLength(count);
    for (const choice of choices) {
      await page.mouse.move(
        choice.bounds.x + choice.bounds.width / 2,
        choice.bounds.y + choice.bounds.height / 2
      );
      await expect
        .poll(async () => (await picker())!.images.every((image) => image.colors > 20))
        .toBe(true);
    }
    await page.screenshot({ path: test.info().outputPath('sticker-picker-expanded.png') });
    const send = ui.getByRole('button', { name: choices[0].label, exact: true });
    await expect(send).toBeVisible();
    const before = (await status(page)).state.currentRound.discards;
    await send.click();
    const toggle = ui.getByRole('button', { name: 'Stickers', exact: true });
    await expect.poll(() => toggle.getAttribute('aria-expanded')).toBe('false');
    for (const other of game.pages)
      await expect
        .poll(async () => (await status(other)).state.stickers?.[0]?.player)
        .toBe(game.players[0]);
    const stickers = () => page.evaluate(() => window.__skadiMultiplayer.stickers());
    let visible: Awaited<ReturnType<typeof stickers>> = [];
    await expect
      .poll(async () => {
        visible = await stickers();
        return visible.filter((sticker) => sticker.alpha === 1).length;
      })
      .toBe(1);
    // Keep the frame that satisfied the visibility assertion: the reaction can
    // expire between separate browser evaluations on a busy four-player table.
    const [shown] = visible;
    expect(shown.name).toBe('player-sticker-' + game.players[0]);
    expect(shown.left).toBeGreaterThan(150);
    expect(shown.left).toBeLessThan(350);
    // Reactions replace a 112 px avatar at 130%; this table uses half scale.
    expect(shown.width).toBeCloseTo(112 * 1.3 * 0.5);
    expect(shown.shadow).toBeCloseTo(14.56 * 0.5);
    expect(await picker()).toMatchObject({ selected: false, bordered: false });
    await page.screenshot({ path: test.info().outputPath('sticker-picker.png') });
    expect((await status(page)).state.currentRound.discards).toEqual(before);
    await expect
      .poll(async () => page.evaluate(() => window.__skadiMultiplayer.stickers().length))
      .toBe(0);
    await toggle.click();
    await expect.poll(() => toggle.getAttribute('aria-expanded')).toBe('true');
    await expect
      .poll(() => ui.getByRole('button', { name: /^Send sticker:/ }).count())
      .toBeGreaterThan(0);
    expect(game.errors).toEqual([]);
  } finally {
    await game.close();
  }
});

test('four winds broadcasts the final discard before the abortive draw', async ({
  browser,
  request,
}) => {
  test.setTimeout(120_000);
  const game = await table(browser, request, 'four-winds', 'final-wind-discard');
  try {
    let lastWind = -1;
    for (const [seat, page] of game.pages.entries()) {
      await expect.poll(async () => (await status(page)).request?.type).toBe('egress_tileTaken');
      const wind = (await status(page)).snapshot!.hand.find((tile) => Math.floor(tile / 4) === 30)!;
      expect(wind).toBeDefined();
      await discard(page, wind);
      lastWind = wind;
      await answerOthers(game.pages, seat);
    }
    for (const page of game.pages) {
      await expect
        .poll(async () => (await status(page)).snapshot?.roundResult?.action.status.type)
        .toBe('abortiveDraw');
      const events = (await status(page)).events;
      const discardIndex = events.findIndex(
        (event) =>
          event.name === 'tileDiscarded' &&
          (event.data as ActionEgressTileDiscarded).status.discardedTile === lastWind
      );
      const resultIndex = events.findIndex((event) => event.name === 'endOfRoundConfirmation');
      expect(discardIndex).toBeGreaterThanOrEqual(0);
      expect(resultIndex).toBeGreaterThan(discardIndex);
      expect(
        (await status(page)).state.currentRound.discards.every((river) => river.length === 1)
      ).toBe(true);
    }
    expect(game.errors).toEqual([]);
  } finally {
    await game.close();
  }
});

test('abortive draw button ends the round for all four players', async ({ browser, request }) => {
  test.setTimeout(90_000);
  const game = await table(browser, request, 'abortive-draw', 'abortive-draw-button', false, {
    turnMs: 120_000,
    roundResultsMs: 120_000,
  });
  try {
    const button = canvasUi(game.pages[0]).getByRole('button', { name: 'Draw', exact: true });
    await expect(button).toBeEnabled();
    await button.click();
    for (const page of game.pages) {
      await expect
        .poll(
          async () => (await status(page)).state.currentGame.roundConfirmationScreen?.status.type
        )
        .toBe('abortiveDraw');
      expect((await status(page)).state.currentGame.roundConfirmationScreen?.status).toMatchObject({
        player: game.players[0],
      });
    }
    expect(game.errors).toEqual([]);
  } finally {
    await game.close();
  }
});

for (const recover of [false, true])
  test(`SKADI-087: spectator results resume by ${recover ? 'foreground recovery' : 'seven-second auto-close'}`, async ({
    browser,
    request,
  }) => {
    test.setTimeout(150_000);
    const game = await table(
      browser,
      request,
      'tsumo',
      'watch-results',
      false,
      { turnMs: 120_000, reserveMs: 20_000, roundResultsMs: 120_000 },
      0
    );
    const server = process.env.NJORD_MULTIPLAYER_URL!;
    const matchId = (await status(game.pages[0])).state.currentMatchId!;
    const context = await addonContext(browser, { viewport: { width: 1280, height: 768 } });
    await context.addCookies([
      { name: 'pid', value: '99', url: process.env.SKADI_URL! },
      { name: 'auth', value: 'test-player-99', url: process.env.SKADI_URL! },
    ]);
    const page = await context.newPage();
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.route('**/app/watch/api.ts*', async (route) => {
      const response = await route.fetch();
      await route.fulfill({
        response,
        body: (await response.text()).replaceAll(
          'import.meta.env.VITE_NJORD_URL',
          JSON.stringify(server)
        ),
      });
    });
    const watched = () =>
      page.evaluate(() =>
        (
          window as unknown as {
            __skadiWatch?: {
              state(): {
                replay?: { phase: string; epoch: number };
                currentRound: {
                  riichi: boolean[];
                  discards: number[][];
                  tableState: { currentRound: number };
                };
              };
            };
          }
        ).__skadiWatch?.state()
      );
    const ui = canvasUi(page);
    try {
      await page.goto(`${process.env.SKADI_URL}/watch/${matchId}`);
      await expect(
        ui.getByRole('button', { name: 'Show score differences', exact: true })
      ).toBeVisible({ timeout: 30_000 });
      expect((await watched())!.currentRound.riichi).toEqual([false, false, false, false]);
      await ui.getByRole('button', { name: 'Show score differences', exact: true }).click();
      await expect(ui.getByRole('button', { name: 'Show scores', exact: true })).toBeVisible();
      await ui.getByRole('button', { name: 'Show scores', exact: true }).click();
      await play(game.pages[0], { type: 'declareTsumo', player: game.players[0] });
      for (let seat = 0; seat < 4; seat++) {
        await expect
          .poll(async () => !!(await status(game.pages[seat])).snapshot?.roundResult)
          .toBe(true);
        await play(game.pages[seat], { type: 'confirm', player: game.players[seat] });
      }
      await expect
        .poll(async () => (await status(game.pages[0])).snapshot?.roundResult)
        .toBeUndefined();
      const results = ui.getByRole('dialog', { name: 'Round results', exact: true });
      await expect(results).toBeVisible({ timeout: 30_000 });
      await expect(ui.getByRole('button', { name: 'Continue', exact: true })).toBeEnabled({
        timeout: 30_000,
      });
      if (recover) {
        const epoch = (await watched())!.replay!.epoch;
        await page.evaluate(() => {
          window.dispatchEvent(new Event('blur'));
          window.dispatchEvent(new Event('focus'));
        });
        await expect.poll(async () => (await watched())?.replay?.epoch).toBeGreaterThan(epoch);
      }
      await expect
        .poll(async () => (await watched())?.replay?.phase, { timeout: 30_000 })
        .toBe('table');
      await expect(results).not.toBeVisible({ timeout: 30_000 });
      expect((await watched())!.currentRound.tableState.currentRound).toBe(
        (await status(game.pages[0])).snapshot!.currentRound
      );
      // The recovered room stays attached to subsequent released updates.
      const after = await status(game.pages[0]);
      const active = game.players.indexOf(after.snapshot!.currentPlayer);
      const actor = await status(game.pages[active]);
      await play(game.pages[active], {
        type: 'discardTile',
        player: game.players[active],
        tile: actor.snapshot!.discardableTiles![0],
      });
      await expect
        .poll(async () => (await watched())!.currentRound.discards.flat().length)
        .toBeGreaterThan(0);
      await page.screenshot({ path: `test-results/skadi-watch-resumed-${recover}.png` });
      expect(errors).toEqual([]);
    } finally {
      await context.close();
      await game.close();
    }
  });

test('SKADI-091: watching a riichi shows one declaration, a sideways discard and an undimmed hand', async ({
  browser,
  request,
}) => {
  test.setTimeout(120_000);
  const game = await table(
    browser,
    request,
    'riichi',
    'watch-riichi',
    false,
    { turnMs: 120_000, reserveMs: 20_000 },
    0
  );
  const server = process.env.NJORD_MULTIPLAYER_URL!;
  const matchId = (await status(game.pages[0])).state.currentMatchId!;
  const context = await addonContext(browser, { viewport: { width: 1280, height: 768 } });
  await context.addCookies([
    { name: 'pid', value: '99', url: process.env.SKADI_URL! },
    { name: 'auth', value: 'test-player-99', url: process.env.SKADI_URL! },
  ]);
  const page = await context.newPage();
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.route('**/app/watch/api.ts*', async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      body: (await response.text()).replaceAll(
        'import.meta.env.VITE_NJORD_URL',
        JSON.stringify(server)
      ),
    });
  });
  const riichi = () =>
    page.evaluate(
      () =>
        (
          window as unknown as {
            __skadiWatch?: { state(): { currentRound: { riichi: boolean[] } } };
          }
        ).__skadiWatch?.state().currentRound.riichi
    );
  const tiles = () =>
    page.evaluate(
      async (paths) => {
        const { res } = await import(paths.resources);
        const { inspectTiles } = await import(paths.inspection);
        return inspectTiles(res.mat.table.getScene()) as Array<{
          tileId: number;
          seat: number;
          zone: string;
          visible: boolean;
          locked: boolean;
          rotation: number[];
        }>;
      },
      { resources: '/app/gui/scene/resources.ts', inspection: '/app/testing/sceneInspection.ts' }
    );
  try {
    await page.goto(`${process.env.SKADI_URL}/watch/${matchId}`);
    await expect(
      canvasUi(page).getByRole('button', { name: 'Show all hands', exact: true })
    ).toBeEnabled({ timeout: 30_000 });
    await expect.poll(riichi).toEqual([false, false, false, false]);
    const draw = (await status(game.pages[0])).request;
    if (draw?.type !== 'egress_tileTaken' || typeof draw.status.canRiichi !== 'object')
      throw new Error('Missing riichi offer');
    const tile = Number(Object.keys(draw.status.canRiichi)[0]);
    await discard(game.pages[0], tile, true);
    await expect.poll(riichi).toEqual([true, false, false, false]);
    await expect
      .poll(
        async () => {
          const river = (await tiles()).find(
            (entry) =>
              entry.visible && entry.seat === 0 && entry.zone === 'discard' && entry.tileId === tile
          );
          return river ? Math.abs(river.rotation[1] - Math.PI / 2) < 0.06 : false;
        },
        { timeout: 30_000 }
      )
      .toBe(true);
    const hand = (await tiles()).filter(
      (entry) => entry.visible && entry.seat === 0 && entry.zone === 'hand'
    );
    expect(hand).toHaveLength(13);
    expect(hand.every((entry) => !entry.locked)).toBe(true);
    await page.screenshot({ path: 'test-results/skadi-watch-riichi.png' });
    expect(errors).toEqual([]);
  } finally {
    await context.close();
    await game.close();
  }
});

test('SKADI-075: signed-in spectators wait for delayed state, switch views and cannot see the wall', async ({
  browser,
  request,
}) => {
  test.setTimeout(150_000);
  const game = await table(
    browser,
    request,
    undefined,
    'spectator-2026',
    false,
    { turnMs: 120_000, reserveMs: 20_000 },
    30
  );
  // Keep the four fixture sockets live without competing with the spectator's
  // startup avatar preparation for software-rendering time.
  await Promise.all(
    game.pages.map((page) => page.evaluate(() => window.__skadiMultiplayer.pauseRendering(true)))
  );
  const context = await addonContext(browser, { viewport: { width: 1280, height: 768 } });
  const page = await context.newPage();
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const current = await status(game.pages[0]);
  const matchId = current.state.currentMatchId!;
  const server = process.env.NJORD_MULTIPLAYER_URL!;
  await context.addCookies([
    { name: 'pid', value: '99', url: process.env.SKADI_URL! },
    { name: 'auth', value: 'test-player-99', url: process.env.SKADI_URL! },
  ]);
  // Route only the spectator transport to the isolated real-Redis fixture.
  await page.route('**/app/watch/api.ts*', async (route) => {
    const response = await route.fetch();
    const source = (await response.text()).replaceAll(
      'import.meta.env.VITE_NJORD_URL',
      JSON.stringify(server)
    );
    await route.fulfill({ response, body: source });
  });
  type WatchState = {
    replay?: { showAll: boolean; seat: number };
    currentRound: { hand: number[]; canDiscard?: boolean };
    currentGame: { sessionResult?: unknown };
  };
  const watched = () =>
    page.evaluate(() =>
      (window as unknown as { __skadiWatch?: { state(): WatchState } }).__skadiWatch?.state()
    );
  try {
    await page.goto(`${process.env.SKADI_URL}/watch/${matchId}`);
    await expect(canvasUi(page).getByText('Wait for the game start', { exact: true })).toBeVisible({
      timeout: 15_000,
    });
    await expect(canvasUi(page).getByText(/Starting in \d{2}:\d{2}/)).toBeVisible();
    await expect(
      canvasUi(page).getByRole('button', { name: 'Exit watch', exact: true })
    ).toBeVisible();
    expect(await watched()).toBeUndefined();
    await page.screenshot({ path: 'test-results/skadi-spectator-waiting.png' });
    await expect.poll(async () => !!(await watched())?.replay, { timeout: 45_000 }).toBe(true);
    await expect(
      canvasUi(page).getByRole('button', { name: 'Show all hands', exact: true })
    ).toBeVisible({ timeout: 30_000 });
    expect((await watched())!.currentRound.canDiscard).toBe(false);
    expect((await watched())!.currentRound.hand).toEqual(current.snapshot!.hand);
    await expect
      .poll(
        () =>
          page.evaluate(() =>
            (window as unknown as { __skadiWatch: { rendered(): boolean } }).__skadiWatch.rendered()
          ),
        { timeout: 30_000 }
      )
      .toBe(true);
    await page.screenshot({ path: 'test-results/skadi-spectator-before-controls.png' });
    await canvasUi(page).getByRole('button', { name: 'Show all hands', exact: true }).click();
    expect((await watched())!.replay?.showAll).toBe(true);
    await canvasUi(page)
      .getByRole('button', { name: `View as Player ${game.players[2]}`, exact: true })
      .click();
    await expect.poll(async () => (await watched())?.replay?.seat).toBe(2);
    expect((await watched())!.currentRound.hand).toEqual(
      (await status(game.pages[2])).snapshot!.hand
    );
    expect(
      (await canvasUi(page).getByRole('button').all()).some(
        (control) => control.label === 'Show wall'
      )
    ).toBe(false);
    expect(
      (await canvasUi(page).getByRole('button').all()).some(
        (control) => control.label === 'Discard'
      )
    ).toBe(false);
    await page.reload();
    await expect.poll(async () => !!(await watched())?.replay, { timeout: 30_000 }).toBe(true);
    await expect
      .poll(
        () =>
          page.evaluate(() =>
            (window as unknown as { __skadiWatch: { rendered(): boolean } }).__skadiWatch.rendered()
          ),
        { timeout: 30_000 }
      )
      .toBe(true);
    await page.screenshot({ path: 'test-results/skadi-spectator.png' });
    const closed = await request.post(`${server}/close`, { data: { matchId } });
    expect(closed.ok()).toBe(true);
    await expect(canvasUi(page).getByText('Game interrupted', { exact: true })).toBeVisible({
      timeout: 45_000,
    });
    await page.reload();
    await expect(canvasUi(page).getByText('Game already ended', { exact: true })).toBeVisible({
      timeout: 15_000,
    });
    expect(errors).toEqual([]);
  } finally {
    await context.close();
    await game.close();
  }
});

test('SKADI-076: spectators retain the final delay and leave results for the originating lobby', async ({
  browser,
  request,
}) => {
  test.setTimeout(120_000);
  const game = await table(
    browser,
    request,
    undefined,
    'watch-finish-2026',
    false,
    { turnMs: 120_000, reserveMs: 20_000 },
    5
  );
  const server = process.env.NJORD_MULTIPLAYER_URL!;
  const matchId = (await status(game.pages[0])).state.currentMatchId!;
  const context = await addonContext(browser, { viewport: { width: 1280, height: 768 } });
  await context.addCookies([
    { name: 'pid', value: '99', url: process.env.SKADI_URL! },
    { name: 'auth', value: 'test-player-99', url: process.env.SKADI_URL! },
  ]);
  const page = await context.newPage();
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.route('**/app/watch/api.ts*', async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      body: (await response.text()).replaceAll(
        'import.meta.env.VITE_NJORD_URL',
        JSON.stringify(server)
      ),
    });
  });
  const phase = () =>
    page.evaluate(
      () =>
        (
          window as unknown as { __skadiWatch?: { state(): { replay?: { phase: string } } } }
        ).__skadiWatch?.state().replay?.phase
    );
  try {
    await page.goto(`${process.env.SKADI_URL}/watch/${matchId}?lobby=0`);
    await expect.poll(phase, { timeout: 30_000 }).toBe('table');
    const finished = await request.post(`${server}/finish`, { data: { matchId } });
    await expect(finished).toBeOK();
    await page.waitForTimeout(2000);
    expect(await phase()).toBe('table');
    await expect.poll(phase, { timeout: 10_000 }).toBe('sessionResults');
    await expect(
      canvasUi(page).getByRole('button', { name: 'Return to lobby', exact: true })
    ).toBeVisible({ timeout: 30_000 });
    await expect
      .poll(
        () =>
          page.evaluate(() =>
            (window as unknown as { __skadiWatch: { rendered(): boolean } }).__skadiWatch.rendered()
          ),
        { timeout: 30_000 }
      )
      .toBe(true);
    await page.screenshot({ path: 'test-results/skadi-spectator-results.png' });
    // Observe the real return URL without entering an unrelated fixture-only event in Mimir.
    await page.route('**/?lobby=*&watchList=1', (route) =>
      route.fulfill({ contentType: 'text/html', body: '<p>Returned to lobby</p>' })
    );
    await canvasUi(page).getByRole('button', { name: 'Return to lobby', exact: true }).click();
    await expect(page).toHaveURL(
      new RegExp(`lobby=${Math.floor(game.players[0] / 4)}&watchList=1$`)
    );
    expect(errors).toEqual([]);
  } finally {
    await context.close();
    await game.close();
  }
});

test('SKADI-077: an unregistered signed-in viewer can browse a scoped lobby list and share its watch URL', async ({
  browser,
  request,
}) => {
  test.setTimeout(120_000);
  const game = await table(
    browser,
    request,
    undefined,
    'watch-list-2026',
    false,
    { turnMs: 120_000, reserveMs: 20_000 },
    0
  );
  const server = process.env.NJORD_MULTIPLAYER_URL!;
  const matchId = (await status(game.pages[0])).state.currentMatchId!;
  const lobby = Math.floor(game.players[0] / 4);
  const [person] = await createTestAccounts(request, 1);
  const authorization = await request.post(`${process.env.FREY_URL}/v2/common.Frey/Authorize`, {
    data: { email: person.email, password: person.password },
  });
  await expect(authorization).toBeOK();
  const credentials: { personId: number; authToken: string } = await authorization.json();
  const context = await addonContext(browser, { viewport: { width: 1280, height: 768 } });
  const page = await context.newPage();
  await page.addInitScript(() => {
    const music: { source: AudioBufferSourceNode; ended: boolean }[] = [];
    Object.assign(window, { __watchMusic: music });
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      start.apply(this, args);
      if (!this.loop) return;
      const entry = { source: this, ended: false };
      music.push(entry);
      this.addEventListener('ended', () => (entry.ended = true), { once: true });
    };
  });
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.route('**/app/watch/api.ts*', async (route) => {
    const response = await route.fetch();
    const body = (await response.text())
      .replaceAll('import.meta.env.VITE_NJORD_URL', JSON.stringify(server))
      .replace(
        /\{\s*personId,\s*authToken\s*\}/,
        '{ personId, authToken: "test-player-" + personId }'
      );
    expect(body).toContain('authToken: "test-player-"');
    await route.fulfill({ response, body });
  });
  try {
    await page.goto(`${process.env.SKADI_URL}/watch/${matchId}?lobby=${lobby}`);
    await expect(page).toHaveURL(new RegExp(`watch=${matchId}&lobby=${lobby}$`));
    await context.addCookies([
      { name: 'pid', value: String(credentials.personId), url: process.env.SKADI_URL! },
      { name: 'auth', value: credentials.authToken, url: process.env.SKADI_URL! },
    ]);
    await page.goto(`${process.env.SKADI_URL}/?lobby=${lobby}&watchList=1`);
    await expect(canvasUi(page).getByText('Ongoing games', { exact: true })).toBeVisible({
      timeout: 30_000,
    });
    await expect(
      canvasUi(page).getByText(game.players.map((id) => `Player ${id}`).join(' · '), {
        exact: true,
      })
    ).toBeVisible({ timeout: 15_000 });
    await expect(canvasUi(page).getByRole('button', { name: 'Watch', exact: true })).toHaveCount(1);
    await page.screenshot({ path: 'test-results/skadi-spectator-list.png' });
    const newTab = context.waitForEvent('page');
    await canvasUi(page).getByRole('button', { name: 'Open in new tab', exact: true }).click();
    const opened = await newTab;
    await expect(opened).toHaveURL(`${process.env.SKADI_URL}/watch/${matchId}?lobby=${lobby}`);
    await opened.close();
    await expect(page).toHaveURL(new RegExp(`watchList=1$`));
    // Exercise the HTTP clipboard fallback while observing the real browser copy operation.
    await page.evaluate(() => {
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: undefined });
      const original = document.execCommand.bind(document);
      document.execCommand = (command, showUi, value) => {
        const copied = (document.activeElement as HTMLTextAreaElement)?.value;
        const success = original(command, showUi, value);
        if (command === 'copy') Object.assign(window, { __watchCopy: { copied, success } });
        return success;
      };
    });
    await canvasUi(page).getByRole('button', { name: 'Copy link', exact: true }).click();
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            (window as unknown as { __watchCopy?: { copied: string; success: boolean } })
              .__watchCopy
        )
      )
      .toEqual({
        copied: `${process.env.SKADI_URL}/watch/${matchId}?lobby=${lobby}`,
        success: true,
      });
    const audio = () =>
      page.evaluate(() => {
        const music = (
          window as unknown as {
            __watchMusic: { source: AudioBufferSourceNode; ended: boolean }[];
          }
        ).__watchMusic;
        return {
          contexts: new Set(music.map((entry) => entry.source.context)).size,
          playing: music.filter((entry) => !entry.ended && entry.source.context.state === 'running')
            .length,
        };
      });
    await expect.poll(audio).toEqual({ contexts: 1, playing: 1 });
    const originalCanvas = await page.locator('.applicationCanvas').elementHandle();
    expect(originalCanvas).not.toBeNull();
    const timeOrigin = await page.evaluate(() => performance.timeOrigin);
    await canvasUi(page).getByRole('button', { name: 'Watch', exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/watch/${matchId}\\?lobby=${lobby}$`));
    await expect
      .poll(
        () =>
          page.evaluate(
            () =>
              !!(window as unknown as { __skadiWatch?: { state(): unknown } }).__skadiWatch?.state()
          ),
        { timeout: 30_000 }
      )
      .toBe(true);
    await expect.poll(audio).toEqual({ contexts: 1, playing: 1 });
    expect(await page.evaluate(() => performance.timeOrigin)).toBe(timeOrigin);
    expect(
      await originalCanvas.evaluate(
        (canvas) => canvas === document.querySelector('.applicationCanvas')
      )
    ).toBe(true);
    await page.evaluate(() => history.back());
    await expect(page).toHaveURL(new RegExp(`watchList=1$`));
    await expect(canvasUi(page).getByText('Ongoing games', { exact: true })).toBeVisible();
    await expect.poll(audio).toEqual({ contexts: 1, playing: 1 });
    await page.evaluate(() => history.forward());
    await expect(page).toHaveURL(new RegExp(`/watch/${matchId}\\?lobby=${lobby}$`));
    await expect(
      canvasUi(page).getByRole('button', { name: 'Exit watch', exact: true })
    ).toBeVisible();
    await expect.poll(audio).toEqual({ contexts: 1, playing: 1 });
    await canvasUi(page).getByRole('button', { name: 'Exit watch', exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`watchList=1$`));
    await expect(canvasUi(page).getByText('Ongoing games', { exact: true })).toBeVisible();
    expect(await page.evaluate(() => performance.timeOrigin)).toBe(timeOrigin);
    expect(errors).toEqual([]);
  } finally {
    await context.close();
    await game.close();
  }
});

test('SKADI-066: completed common games publish public replays with read-only navigation and full walls', async ({
  browser,
  request,
}) => {
  test.setTimeout(180_000);
  const people = await createTestAccounts(request, 4);
  // Online replays display nicknames; keep this fixture's viewpoint labels unique.
  for (const person of people) {
    const frey = `${process.env.FREY_URL}/v2/common.Frey`;
    const authorization = await request.post(`${frey}/Authorize`, {
      data: { email: person.email, password: person.password },
    });
    const { authToken } = await authorization.json();
    person.title = `Player${person.id}`;
    await expect(
      await request.post(`${frey}/UpdatePersonalInfo`, {
        headers: { 'X-Current-Person-Id': String(person.id), 'X-Auth-Token': authToken },
        data: { ...person, nickname: person.title },
      })
    ).toBeOK();
  }
  const response = await request.post(`${process.env.NJORD_MULTIPLAYER_URL}/completeEvent`, {
    data: { eventId: 0, players: people.map((person) => person.id) },
    timeout: 90_000,
  });
  await expect(response).toBeOK();
  const completed = await response.json();
  expect(completed.recorded).toBe(false);
  expect(completed.sessionHash).toBeUndefined();
  const rawUrl = new URL(`/replays/${completed.matchId}.json`, process.env.SKADI_URL).href;
  const fileResponse = await request.get(rawUrl);
  await expect(fileResponse).toBeOK();
  expect(fileResponse.headers()['content-type']).toContain('application/json');
  const file = await fileResponse.json();
  expect(file.name).toEqual(people.map((person) => person.title));
  expect(file.pantheon.rounds.length).toBeGreaterThanOrEqual(8);
  expect(
    file.pantheon.rounds.every(
      (round: { wall: number[]; deadWall: number[] }) =>
        new Set([...round.wall, ...round.deadWall]).size === 136
    )
  ).toBe(true);
  const missing = await request.get(
    new URL('/replays/00000000-0000-4000-8000-000000000000.json', process.env.SKADI_URL).href
  );
  expect(missing.status()).toBe(404);
  const context = await addonContext(browser, { viewport: { width: 1280, height: 768 } });
  const page = await context.newPage();
  await page.clock.install();
  const errors: string[] = [];
  const sockets: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('websocket', (socket) => {
    if (!socket.url().includes('vite')) sockets.push(socket.url());
  });
  const state = () =>
    page.evaluate(() =>
      (
        window as unknown as {
          __skadiReplay: {
            state(): {
              round: number;
              cursor: number;
              seat: number;
              showAll: boolean;
              wallOpen: boolean;
              phase: string;
              frame: { hands: number[][]; obtained: number[][] };
            };
          };
        }
      ).__skadiReplay?.state()
    );
  try {
    await page.goto(completed.replayLink);
    const ui = canvasUi(page);
    const next = ui.getByRole('button', { name: 'Next turn', exact: true });
    await expect(next).toBeEnabled({ timeout: 30_000 });
    await expect.poll(async () => (await state()).cursor).toBe(1);
    await expect(ui.getByRole('button', { name: 'Previous turn', exact: true })).toBeDisabled();
    await expect(ui.getByRole('button', { name: 'Previous round', exact: true })).toBeDisabled();
    expect((await state()).seat).toBe(0);
    await page.screenshot({ path: 'test-results/replay-initial.png' });
    await next.click();
    await expect.poll(async () => (await state()).cursor).toBe(3);
    await expect(next).toBeEnabled();
    // Leave the central score display available for its score-difference toggle.
    await page.mouse.click(850, 500);
    await expect.poll(async () => (await state()).cursor).toBe(5);
    await expect(next).toBeEnabled();
    await ui.getByRole('button', { name: 'Previous turn', exact: true }).click();
    await expect.poll(async () => (await state()).cursor).toBe(3);
    await expect(next).toBeEnabled();
    await ui.getByRole('button', { name: 'Show all hands', exact: true }).click();
    await expect(next).toBeEnabled();
    expect((await state()).showAll).toBe(true);
    const rendered = await page.evaluate(
      async (paths) => {
        const { inspectTiles } = await import(paths.inspection);
        const scene = (
          window as unknown as {
            __skadiReplay: {
              scene(): {
                transformNodes: Array<{
                  metadata: { skadiZone?: string; skadiSeat: number };
                  rotation: { z: number };
                }>;
              };
            };
          }
        ).__skadiReplay.scene();
        return {
          tiles: inspectTiles(scene).filter(
            (tile: { visible: boolean; zone: string }) => tile.visible && tile.zone === 'hand'
          ),
          rotations: scene.transformNodes
            .filter(
              (node: { metadata?: { skadiZone?: string } }) => node.metadata?.skadiZone === 'hand'
            )
            .map((node: { metadata: { skadiSeat: number }; rotation: { z: number } }) => ({
              seat: node.metadata.skadiSeat,
              z: node.rotation.z,
            })),
        };
      },
      { inspection: '/app/testing/sceneInspection.ts' }
    );
    expect(
      rendered.tiles.every(
        (tile: { tileId: number; interactive: boolean }) => tile.tileId >= 0 && !tile.interactive
      )
    ).toBe(true);
    expect(
      rendered.rotations
        .filter((entry: { seat: number }) => entry.seat !== 0)
        .every((entry: { z: number }) => Math.abs(entry.z - Math.PI / 2) < 0.001)
    ).toBe(true);
    await ui.getByRole('button', { name: `View as ${people[1].title}`, exact: true }).click();
    await expect(next).toBeEnabled();
    expect(await state()).toMatchObject({ cursor: 3, seat: 1, showAll: true });
    await page.screenshot({ path: 'test-results/replay-all-hands.png' });
    await ui.getByRole('button', { name: 'Show wall', exact: true }).click();
    await expect(ui.getByRole('button', { name: 'Hide wall', exact: true })).toBeVisible();
    await next.click();
    expect(await state()).toMatchObject({ cursor: 5, wallOpen: true });
    await page.screenshot({ path: 'test-results/replay-wall.png' });
    await ui.getByRole('button', { name: 'Hide wall', exact: true }).click();
    expect((await state()).wallOpen).toBe(false);
    await ui.getByRole('button', { name: 'Next round', exact: true }).click();
    await expect(next).toBeEnabled();
    await expect.poll(state).toMatchObject({ round: 1, cursor: 1 });
    await page.reload();
    await expect(next).toBeEnabled({ timeout: 30_000 });
    await expect.poll(state).toMatchObject({ round: 0, cursor: 1, showAll: false });
    const events = file.pantheon.rounds[0].events.length;
    await page.evaluate(
      (cursor) =>
        (
          window as unknown as { __skadiReplay: { seek(round: number, cursor: number): void } }
        ).__skadiReplay.seek(0, cursor),
      events - 1
    );
    await expect(next).toBeEnabled({ timeout: 15_000 });
    await next.click();
    await expect(next).toBeEnabled({ timeout: 15_000 });
    await page.mouse.click(850, 500);
    await expect(next).toBeEnabled({ timeout: 15_000 });
    expect((await state()).phase).toBe('roundResults');
    await replayIdle(page);
    await expect(ui.getByRole('button', { name: 'Continue', exact: true })).toHaveCount(0);
    await page.screenshot({ path: 'test-results/replay-round-results.png' });
    const renderedPage = () =>
      page.evaluate(
        async (paths) => {
          const { inspectRoundResults } = await import(paths.inspection);
          return inspectRoundResults(
            (
              window as unknown as {
                __skadiReplay: { scene(): Parameters<typeof inspectRoundResults>[0] };
              }
            ).__skadiReplay.scene()
          ).page;
        },
        { inspection: '/app/testing/sceneInspection.ts' }
      );
    const pageBefore = await state();
    const resultPageBefore = await renderedPage();
    await pauseSkadiTime(page);
    await advanceSkadiTime(page, 6000);
    expect(await state()).toMatchObject({ phase: pageBefore.phase, cursor: pageBefore.cursor });
    expect(await renderedPage()).toBe(resultPageBefore);
    await page.clock.resume();
    await page.evaluate(
      (round) =>
        (
          window as unknown as { __skadiReplay: { seek(round: number, cursor: number): void } }
        ).__skadiReplay.seek(round, 0),
      file.pantheon.rounds.length - 1
    );
    await replayIdle(page);
    await expect(ui.getByRole('button', { name: 'Next round', exact: true })).toBeEnabled({
      timeout: 15_000,
    });
    await ui.getByRole('button', { name: 'Next round', exact: true }).click();
    await expect(ui.getByRole('button', { name: 'Previous turn', exact: true })).toBeEnabled({
      timeout: 15_000,
    });
    expect((await state()).phase).toBe('sessionResults');
    await expect(ui.getByLabel('Replay link', { exact: true })).toBeVisible();
    await expect(ui.getByRole('button', { name: 'Open replay', exact: true })).toBeEnabled();
    await page.evaluate(() => {
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: undefined });
      const original = document.execCommand.bind(document);
      document.execCommand = (command, showUi, value) => {
        const copied = (document.activeElement as HTMLTextAreaElement)?.value;
        const success = original(command, showUi, value);
        if (command === 'copy') Object.assign(window, { __replayCopy: { copied, success } });
        return success;
      };
    });
    await ui.getByRole('button', { name: 'Copy link', exact: true }).click();
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            (window as unknown as { __replayCopy?: { copied: string; success: boolean } })
              .__replayCopy
        )
      )
      .toEqual({ copied: completed.replayLink, success: true });
    await expect(ui.getByRole('button', { name: 'Copied', exact: true })).toBeVisible();
    await expect(ui.getByText('Replay link copied', { exact: true })).toBeHidden();
    await page.screenshot({ path: 'test-results/replay-game-results.png' });
    const external = new URL('/replay', process.env.SKADI_URL);
    external.searchParams.set('url', `${process.env.NJORD_MULTIPLAYER_URL}/tenhou6`);
    await page.goto(external.href);
    await expect(next).toBeEnabled({ timeout: 30_000 });
    await expect(ui.getByRole('button', { name: 'Show wall', exact: true })).toBeEnabled();
    await expect.poll(async () => (await state()).cursor).toBe(1);
    await next.click();
    await expect.poll(async () => (await state()).cursor).toBe(3);
    await ui.getByRole('button', { name: 'Play', exact: true }).click();
    await expect.poll(async () => (await state()).cursor).toBeGreaterThan(3);
    await ui.getByRole('button', { name: 'Pause', exact: true }).click();
    await replayIdle(page);
    await pauseSkadiTime(page);
    // Pausing still completes the automatic draw belonging to the last discard.
    await expect
      .poll(
        async () => {
          await page.clock.runFor(32);
          return page.evaluate(() => {
            const replayState = (
              window as unknown as {
                __skadiReplay: {
                  state(): {
                    playing: boolean;
                    phase: string;
                    round: number;
                    cursor: number;
                    game: { rounds: Array<{ events: Array<{ type: string }> }> };
                  };
                };
              }
            ).__skadiReplay.state();
            const canvas = document.querySelector('.applicationCanvas') as HTMLCanvasElement & {
              skadiScene(): { activity: { presentation: { busy: boolean } } };
            };
            const pendingDraw =
              replayState.phase === 'table' &&
              replayState.game.rounds[replayState.round].events[replayState.cursor]?.type ===
                'draw';
            return (
              !replayState.playing &&
              !pendingDraw &&
              !canvas.skadiScene().activity.presentation.busy
            );
          });
        },
        { intervals: [0] }
      )
      .toBe(true);
    const pausedCursor = (await state()).cursor;
    await advanceSkadiTime(page, 1000);
    expect((await state()).cursor).toBe(pausedCursor);
    await page.clock.resume();
    for (let step = 0; step < 3; step++) await next.click();
    await expect.poll(async () => (await state()).cursor).toBeGreaterThanOrEqual(pausedCursor + 3);
    await expect(ui.getByRole('status').filter({ hasText: 'Loading' })).toBeHidden();
    expect(errors).toEqual([]);
    expect(sockets.filter((url) => url.includes('socket.io'))).toEqual([]);
  } finally {
    await context.close();
  }
});

test('SKADI-048: a completed common-lobby session persists gaming profiles in Mimir and coins in Frey', async ({
  request,
}) => {
  test.setTimeout(120_000);
  const people = await createTestAccounts(request, 4);
  const personIds = people.map((person) => person.id);
  const read = async () => {
    const response = await request.post(
      `${process.env.MIMIR_URL}/v2/common.Mimir/GetGamingRatings`,
      {
        data: { personIds },
      }
    );
    await expect(response).toBeOK();
    const ratings = (await response.json()).ratings as OnlineRating[];
    // Protobuf JSON omits zero/default fields.
    return ratings.map((rating) => ({
      ...rating,
      rating: rating.rating ?? 0,
      rank: rating.rank ?? 'NOVICE',
    }));
  };
  expect((await read()).map((rating) => ({ rating: rating.rating, rank: rating.rank }))).toEqual(
    personIds.map(() => ({ rating: 0, rank: 'NOVICE' }))
  );
  const completed = await request.post(`${process.env.NJORD_MULTIPLAYER_URL}/completeRanked`, {
    data: { players: personIds },
    timeout: 90_000,
  });
  await expect(completed).toBeOK();
  const result = (await completed.json()) as {
    scores: Record<number, number>;
    ratingChanges: OnlineRatingChange[];
  };
  expect(result.ratingChanges).toHaveLength(4);
  const ratings = await read();
  for (const change of result.ratingChanges) {
    const bonus = [15000, 5000, 0, -10000][change.place - 1];
    const expected = Math.max(0, (result.scores[change.personId] - 25000 + bonus) / 1000);
    expect(change.before).toBe(0);
    expect(change.after).toBe(expected);
    expect(ratings.find((rating) => rating.personId === change.personId)).toMatchObject({
      rating: expected,
      rank: 'NOVICE',
    });
    const expectedCoins = Math.max(
      0,
      3000 +
        Math.trunc((result.scores[change.personId] - 25000) / 100) * 5 +
        (change.place === 1 ? 500 : 0)
    );
    expect(change.coinsBefore).toBe(3000);
    expect(change.coinsAfter).toBe(expectedCoins);
    const person = people.find((candidate) => candidate.id === change.personId)!;
    const auth = await request.post(`${process.env.FREY_URL}/v2/common.Frey/Authorize`, {
      data: { email: person.email, password: person.password },
    });
    await expect(auth).toBeOK();
    const { authToken } = await auth.json();
    const accountResponse = await request.post(
      `${process.env.FREY_URL}/v2/common.Frey/GetOnlineAccount`,
      {
        headers: { 'X-Current-Person-Id': String(person.id), 'X-Auth-Token': authToken },
        data: {},
      }
    );
    await expect(accountResponse).toBeOK();
    const account = (await accountResponse.json()) as OnlineAccount;
    expect(account.coins ?? 0).toBe(expectedCoins);
    const profileResponse = await request.post(
      `${process.env.MIMIR_URL}/v2/common.Mimir/GetGamingProfile`,
      {
        headers: { 'X-Current-Person-Id': String(person.id), 'X-Auth-Token': authToken },
        data: {},
      }
    );
    await expect(profileResponse).toBeOK();
    const profile = await profileResponse.json();
    expect(profile.rating?.rating ?? 0).toBe(expected);
    expect(profile.matches).toBe(1);
    expect(profile.placements).toHaveLength(1);
    expect(profile.places[change.place - 1]).toBe(1);
    expect(
      profile.achievements.find((item: { id: string }) => item.id === 'played-1').unlockedAt
    ).toBeTruthy();
    expect(profile.windWins.reduce((sum: number, count: number) => sum + count, 0)).toBe(
      (profile.riichiWins ?? 0) + (profile.openWins ?? 0) + (profile.damatenWins ?? 0)
    );
  }
});

declare global {
  interface Window {
    __skadiPriorityFrames: Array<{ ron: boolean; actions: string[] }>;
  }
}

for (const scenario of ['ron-priority', 'ron-multiple', 'ron-kan', 'kan-priority'] as const) {
  test(`SKADI-047: ${scenario} closes lower-priority choices without waiting`, async ({
    browser,
    request,
  }) => {
    test.setTimeout(120_000);
    const game = await table(browser, request, scenario, 'call-priority-2026');
    try {
      const [dealer, chi, pon, winner] = game.pages;
      const draw = (await status(dealer)).request;
      if (draw?.type !== 'egress_tileTaken') throw new Error('Expected draw');
      await discard(dealer, draw.status.takenTile);
      await idle(chi);
      await clickHud(chi, 'Chi');
      await expect(canvasUi(chi).getByRole('button', { name: /^Declare / })).toHaveCount(3);
      await chi.evaluate(
        async (paths) => {
          const { res } = await import(paths.resources);
          const { inspectHudAnnouncements, inspectHud } = await import(paths.inspection);
          const scene = res.mat.table.getScene() as {
            onBeforeRenderObservable: { add: (callback: () => void) => void };
            layers: Array<{
              name: string;
              isEnabled: boolean;
              bind?: (effect: {
                setFloat4(): void;
                setTexture(): void;
                setFloat(name: string, value: number): void;
              }) => void;
            }>;
          };
          window.__skadiPriorityFrames = [];
          scene.onBeforeRenderObservable.add(() => {
            if (!inspectHudAnnouncements(scene).length) return;
            const ron = scene.layers.some((layer) => {
              if (layer.name !== 'skadi_declaration_title_layer' || !layer.isEnabled) return false;
              let row = -1;
              let opacity = 0;
              // Read the uniforms used by the prepared seven-row title atlas.
              // Playback no longer toggles individual GUI image controls.
              layer.bind?.({
                setFloat4() {},
                setTexture() {},
                setFloat(name, value) {
                  if (name === 'row') row = value;
                  if (name === 'opacity') opacity = value;
                },
              });
              return row === 4 && opacity > 0;
            });
            window.__skadiPriorityFrames.push({
              ron,
              actions: inspectHud(scene).map((control: { id: string }) => control.id),
            });
          });
        },
        { resources: '/app/gui/scene/resources.ts', inspection: '/app/testing/sceneInspection.ts' }
      );
      if (scenario === 'ron-multiple' || scenario === 'kan-priority') {
        const offer = (await status(pon)).request;
        if (offer?.type !== 'egress_tileDiscarded' || !Array.isArray(offer.status.canPon))
          throw new Error('Expected meld offer');
        const own =
          scenario === 'kan-priority'
            ? (await status(pon)).state.currentRound.hand.filter(
                (id) => Math.floor(id / 4) === Math.floor(draw.status.takenTile / 4)
              )
            : offer.status.canPon[0];
        await play(pon, {
          type: 'declareMeld',
          player: game.players[2],
          meld: {
            type: scenario === 'kan-priority' ? 'daiminkan' : 'pon',
            tileIds: [...own, draw.status.takenTile],
            takenFrom: game.players[0],
            takenId: draw.status.takenTile,
          },
        });
        await expect(canvasUi(chi).getByRole('button', { name: 'Chi', exact: true })).toBeHidden();
        await expect(canvasUi(chi).getByRole('button', { name: /^Declare / })).toHaveCount(0);
        if (scenario === 'ron-multiple') {
          expect((await status(chi)).snapshot!.roundResult).toBeUndefined();
          expect((await status(chi)).snapshot!.melds[game.players[2]]).toBeUndefined();
          expect((await status(winner)).request).toMatchObject({ status: { canRon: true } });
        }
      }
      if (scenario !== 'kan-priority') {
        await chi.bringToFront();
        await play(winner, { type: 'declareRon', player: game.players[3] });
        await expect
          .poll(async () => (await status(chi)).snapshot?.roundResult?.action.status.type)
          .toBe('ron');
        await expect
          .poll(async () =>
            chi.evaluate(() => window.__skadiPriorityFrames.some((frame) => frame.ron))
          )
          .toBe(true);
        const frames = await chi.evaluate(() =>
          window.__skadiPriorityFrames.filter((frame) => frame.ron)
        );
        expect(frames.length).toBeGreaterThan(0);
        expect(
          frames.every((frame) =>
            frame.actions.every(
              (id) => !['chi', 'pon', 'kan'].includes(id) && !id.startsWith('choice-')
            )
          )
        ).toBe(true);
        expect((await status(chi)).snapshot!.melds[game.players[2]]).toBeUndefined();
      } else {
        await expect
          .poll(async () => (await status(chi)).snapshot!.melds[game.players[2]]?.[0]?.type)
          .toBe('daiminkan');
      }
      expect(game.errors).toEqual([]);
    } finally {
      await game.close();
    }
  });
}

test('SKADI-046: scored waits are private, restored on reconnect and rendered in one popup', async ({
  browser,
  request,
}) => {
  test.setTimeout(120_000);
  const game = await table(browser, request, 'waits', 'wait-preview-2026');
  try {
    const page = game.pages[0];
    await idle(page);
    const before = await status(page);
    const waits = before.snapshot!.discardWaits!;
    expect(waits[104]).toEqual([19, 22, 25].map((tileType) => ({ tileType, han: 1 })));
    expect(waits[76]).toEqual([20, 23, 26].map((tileType) => ({ tileType, han: 0 })));
    for (const other of game.pages.slice(1))
      expect((await status(other)).snapshot!.discardWaits).toBeUndefined();
    await page.reload();
    await page.waitForFunction(() => !!window.__skadiMultiplayer);
    await expect.poll(async () => (await status(page)).snapshot?.discardWaits).toEqual(waits);
    await expect(page.locator('canvas')).toBeVisible();
    await idle(page);
    expect((await status(page)).snapshot!.discardWaits).toEqual(waits);
    const point = await page.evaluate(() =>
      window.__skadiMultiplayer.point({ tileId: 104, seat: 0, zone: 'hand' })
    );
    await page.mouse.move(point.x, point.y);
    const tooltip = canvasUi(page).getByRole('tooltip', { name: 'Ron waits' });
    await expect(tooltip).toHaveCount(1);
    await expect(tooltip.getByText('3 left', { exact: true })).toHaveCount(3);
    await expect(tooltip.getByText('No yaku', { exact: true })).toHaveCount(0);
    await expect(tooltip).not.toContainText('han');
    expect(waits[104].map((wait) => wait.tileType)).toEqual([19, 22, 25]);
    const noYakuPoint = await page.evaluate(() =>
      window.__skadiMultiplayer.point({ tileId: 76, seat: 0, zone: 'hand' })
    );
    await page.mouse.move(noYakuPoint.x, noYakuPoint.y);
    await expect(tooltip.getByText('No yaku', { exact: true })).toHaveCount(3);
    await expect(tooltip).not.toContainText('han');
    await page.mouse.move(point.x, point.y);
    await expect(tooltip.getByText('No yaku', { exact: true })).toHaveCount(0);
    await page.mouse.click(point.x, point.y);
    await expect(tooltip).toBeHidden();
    await expect
      .poll(async () => (await status(page)).snapshot!.discards[game.players[0]] ?? [])
      .toContain(104);
    expect((await status(page)).snapshot!.discardWaits).toBeUndefined();
    expect(game.errors).toEqual([]);
  } finally {
    await game.close();
  }
});

test('SKADI-028: Njord discards on timeout while a client is offline and reconnect preserves the spent reserve', async ({
  browser,
  request,
}) => {
  test.setTimeout(120_000);
  const game = await table(
    browser,
    request,
    undefined,
    'timer-offline-2026',
    false,
    standardTiming
  );
  try {
    const [offline, observer] = game.pages;
    const player = game.players[0];
    await expect.poll(async () => (await status(offline)).state.connection?.rttMs).toBeDefined();
    const before = await status(offline);
    const clock = before.state.timing!.clocks[player];
    expect(clock.expiresAt - clock.startedAt).toBe(50_000);
    const drawn = before.snapshot!.drawnTile!.tile;
    await offline.context().setOffline(true);
    await expect.poll(async () => (await status(offline)).state.connection?.connected).toBe(false);
    await expect
      .poll(async () => (await status(observer)).snapshot!.discards[player] ?? [], {
        timeout: 60_000,
      })
      .toContain(drawn);
    await offline.context().setOffline(false);
    await expect
      .poll(async () => (await status(offline)).state.connection?.connected, { timeout: 40_000 })
      .toBe(true);
    await expect.poll(async () => (await status(offline)).state.timing?.reserveMs[player]).toBe(0);
    expect((await status(offline)).state.timing!.clocks[player]?.requestId).not.toBe(
      clock.requestId
    );
    expect(game.errors).toEqual([]);
  } finally {
    await game.close();
  }
});

test('SKADI-029: results count down after presentation and continue with the server watchdog as fallback', async ({
  browser,
  request,
}) => {
  test.setTimeout(120_000);
  const game = await table(browser, request, 'tsumo', 'timer-results-2026', false, standardTiming);
  try {
    const page = game.pages[0];
    await page.bringToFront();
    await clickHud(page, 'Tsumo');
    await expect
      .poll(async () => (await status(page)).snapshot?.roundResult?.action.status.type)
      .toBe('tsumo');
    const result = await status(page);
    expect(result.snapshot!.roundResult!.confirmed).toBe(false);
    const outcome = result.snapshot!.roundResult!.action.status;
    if (outcome.type !== 'tsumo') throw new Error('Expected Tsumo results');
    const deadWall = result.snapshot!.roundResult!.action.deadWall;
    expect(deadWall?.dora).toEqual(result.snapshot!.indicators);
    expect(result.state.currentGame.roundConfirmationScreen?.deadWall).toEqual(deadWall);
    const revealMs = Math.max(0, Object.keys(outcome.yaku).length * 500 - 200);
    expect(result.state.timing!.clocks[game.players[0]].turnMs).toBe(11_300 + revealMs);
    await expect(
      canvasUi(page).getByRole('button', { name: 'Continue to next round', exact: true })
    ).toBeEnabled({ timeout: 15_000 });
    await expect
      .poll(async () => (await status(page)).snapshot?.roundResult, { timeout: 25_000 })
      .toBeUndefined();
    await idle(page);
    expect((await status(page)).state.currentGame.roundConfirmationScreen).toBeUndefined();
    expect(Object.values((await status(page)).state.timing!.reserveMs)).toEqual([
      20_000, 20_000, 20_000, 20_000,
    ]);
    await expect(
      canvasUi(page).getByRole('button', { name: 'Continue to next round', exact: true })
    ).toHaveCount(0);
    expect(game.errors).toEqual([]);
  } finally {
    await game.close();
  }
});

test('a visible window accepts the first right-click after regaining focus', async ({
  browser,
  request,
}) => {
  test.setTimeout(120_000);
  const game = await table(browser, request, undefined, 'visible-window-first-click');
  try {
    const page = game.pages[0];
    const before = await status(page);
    const drawn = before.snapshot!.drawnTile!.tile;
    await page.evaluate(async () => {
      const path = '/app/gui/settings/gameInput.ts';
      const { setGameInputSetting } = await import(path);
      setGameInputSetting('rightClick', true);
      window.dispatchEvent(new Event('blur'));
      window.dispatchEvent(new Event('focus'));
    });
    const canvas = page.locator('.applicationCanvas');
    const box = (await canvas.boundingBox())!;
    await page.mouse.click(box.x + box.width / 2, box.y + box.height * 0.7, { button: 'right' });
    await expect
      .poll(async () => (await status(page)).state.currentRound.discards[0])
      .toEqual([drawn]);
    expect((await status(page)).state.connection?.presentationEpoch ?? 0).toBe(
      before.state.connection?.presentationEpoch ?? 0
    );
    // A disconnected visible window still reconnects when it regains focus.
    await expect(
      await request.post(`${process.env.NJORD_MULTIPLAYER_URL}/disconnect`, {
        data: { player: game.players[0] },
      })
    ).toBeOK();
    await expect.poll(async () => (await status(page)).state.connection?.connected).toBe(false);
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await expect.poll(async () => (await status(page)).state.connection?.connected).toBe(true);
    await expect
      .poll(async () => (await status(page)).state.connection?.resynchronizing)
      .toBe(false);
    expect(game.errors).toEqual([]);
  } finally {
    await game.close();
  }
});

test('SKADI-045: regaining focus fetches current state and skips queued background animations', async ({
  browser,
  request,
}) => {
  test.setTimeout(180_000);
  const game = await table(browser, request, undefined, 'focus-recovery-2026');
  try {
    const page = game.pages[0];
    const originalGeneration = await page.evaluate(
      () => window.__skadiMultiplayer.activity().generation
    );
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, value: true });
      window.dispatchEvent(new Event('blur'));
      window.__skadiMultiplayer.pauseRendering(true);
    });
    for (let seat = 0; seat < 4; seat++) {
      const current = await status(game.pages[seat]);
      const action = current.request;
      if (action?.type !== 'egress_tileTaken') throw new Error('Expected the next draw');
      await play(game.pages[seat], {
        type: 'discardTile',
        player: game.players[seat],
        tile: action.status.takenTile,
      });
      await expect
        .poll(
          async () => {
            await answerOthers(game.pages, seat);
            const next = await status(game.pages[(seat + 1) % 4]);
            return (
              next.snapshot?.currentPlayer === game.players[(seat + 1) % 4] &&
              next.request?.type === 'egress_tileTaken' &&
              next.request.requestId !== action.requestId
            );
          },
          { timeout: 15_000 }
        )
        .toBe(true);
    }
    const queued = await page.evaluate(() => window.__skadiMultiplayer.activity());
    expect(queued.presentation.pending).toBeGreaterThan(0);
    const before = await status(page);
    const clock = before.state.timing!.clocks[game.players[0]];
    await page.evaluate(() => window.__skadiMultiplayer.watchDraws());
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, value: false });
      window.dispatchEvent(new Event('focus'));
    });
    await expect
      .poll(async () => (await status(page)).state.connection?.presentationEpoch ?? 0)
      .toBeGreaterThan(before.state.connection?.presentationEpoch ?? 0);
    await page.evaluate(() => window.__skadiMultiplayer.whenIdle());
    expect(await page.evaluate(() => window.__skadiMultiplayer.activity().generation)).toBe(
      originalGeneration
    );
    expect(
      await page.evaluate(() =>
        window.__skadiMultiplayer.drawEvents().filter((event) => event.kind === 'draw')
      )
    ).toEqual([]);
    const after = await status(page);
    expect(after.state.connection?.resynchronizing).toBe(false);
    expect(after.state.timing!.clocks[game.players[0]].requestId).toBe(clock.requestId);
    expect(after.state.timing!.clocks[game.players[0]].expiresAt).toBe(clock.expiresAt);
    const tiles = await page.evaluate(() => window.__skadiMultiplayer.inspect());
    expect(
      tiles
        .filter((tile) => tile.visible && tile.zone === 'hand' && tile.seat === 0)
        .map((tile) => tile.tileId)
        .sort((a, b) => a - b)
    ).toEqual([...after.snapshot!.hand].sort((a, b) => a - b));
    assertRivers(tiles, after.state.currentRound.discards);
    expect(await page.evaluate(() => window.__skadiMultiplayer.activity())).toMatchObject({
      animations: 0,
      errors: [],
      presentation: { busy: false, pending: 0 },
    });
    await discard(page, after.snapshot!.drawnTile!.tile);
    expect(game.errors).toEqual([]);
  } finally {
    await game.close();
  }
});

test('SKADI-095: focus restores an advanced round in the existing scene without dealing again', async ({
  browser,
  request,
}) => {
  test.setTimeout(150_000);
  const game = await table(browser, request, 'tsumo', 'focus-round-change', false, {
    turnMs: 120_000,
    reserveMs: 20_000,
    roundResultsMs: 120_000,
  });
  try {
    const page = game.pages[0];
    const original = await status(page);
    const generation = await page.evaluate(() => window.__skadiMultiplayer.activity().generation);
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, value: true });
      window.dispatchEvent(new Event('blur'));
      window.__skadiMultiplayer.pauseRendering(true);
      window.__skadiMultiplayer.watchDraws();
    });
    await play(page, { type: 'declareTsumo', player: game.players[0] });
    for (const [seat, playerPage] of game.pages.entries()) {
      await expect.poll(async () => !!(await status(playerPage)).snapshot?.roundResult).toBe(true);
      await play(playerPage, { type: 'confirm', player: game.players[seat] });
    }
    await expect
      .poll(async () => {
        const snapshot = (await status(page)).snapshot!;
        return (
          !snapshot.roundResult &&
          JSON.stringify([snapshot.currentRound, snapshot.honbaCount]) !==
            JSON.stringify([original.snapshot!.currentRound, original.snapshot!.honbaCount])
        );
      })
      .toBe(true);
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, value: false });
      window.dispatchEvent(new Event('focus'));
    });
    await expect
      .poll(async () => (await status(page)).state.connection?.presentationEpoch ?? 0)
      .toBeGreaterThan(original.state.connection?.presentationEpoch ?? 0);
    await idle(page);
    const latest = await status(page);
    const tiles = await inspect(page);
    expect(
      tiles
        .filter((tile) => tile.visible && tile.zone === 'hand' && tile.seat === 0)
        .map((tile) => tile.tileId)
        .sort((a, b) => a - b)
    ).toEqual([...latest.snapshot!.hand].sort((a, b) => a - b));
    assertRivers(tiles, latest.state.currentRound.discards);
    expect(await page.evaluate(() => window.__skadiMultiplayer.activity())).toMatchObject({
      generation,
      animations: 0,
      errors: [],
      presentation: { busy: false, pending: 0 },
    });
    expect(
      await page.evaluate(() =>
        window.__skadiMultiplayer.drawEvents().filter((event) => event.kind === 'draw')
      )
    ).toEqual([]);
    await expect(
      canvasUi(page).getByRole('status', { name: 'Loading…', exact: true })
    ).toBeHidden();
    await discard(page, latest.snapshot!.drawnTile!.tile);
    expect(game.errors).toEqual([]);
  } finally {
    await game.close();
  }
});

test('SKADI-096: focus interrupts an active tile flight without stale animation completion', async ({
  browser,
  request,
}) => {
  test.setTimeout(120_000);
  const game = await table(browser, request, undefined, 'focus-active-animation');
  try {
    const page = game.pages[0];
    const original = await status(page);
    const generation = await page.evaluate(() => window.__skadiMultiplayer.activity().generation);
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, value: true });
      window.dispatchEvent(new Event('blur'));
      window.__skadiMultiplayer.pauseAnimations(true);
    });
    await play(page, {
      type: 'discardTile',
      player: game.players[0],
      tile: original.snapshot!.drawnTile!.tile,
    });
    await expect
      .poll(() => page.evaluate(() => window.__skadiMultiplayer.activity().animations))
      .toBeGreaterThan(0);
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, value: false });
      window.dispatchEvent(new Event('focus'));
    });
    await expect
      .poll(async () => (await status(page)).state.connection?.presentationEpoch ?? 0)
      .toBeGreaterThan(original.state.connection?.presentationEpoch ?? 0);
    await idle(page);
    const latest = await status(page);
    assertRivers(await inspect(page), latest.state.currentRound.discards);
    expect(await page.evaluate(() => window.__skadiMultiplayer.activity())).toMatchObject({
      generation,
      animations: 0,
      errors: [],
      presentation: { busy: false, pending: 0 },
    });
    await page.evaluate(() => window.__skadiMultiplayer.pauseAnimations(false));
    expect(game.errors).toEqual([]);
  } finally {
    await game.close();
  }
});

test('SKADI-097: focus presents completed results without contacting a finished owner', async ({
  browser,
  request,
}) => {
  test.setTimeout(90000);
  const game = await table(browser, request, undefined, 'focus-completed-game');
  try {
    const page = game.pages[0];
    const original = await status(page);
    const generation = await page.evaluate(() => window.__skadiMultiplayer.activity().generation);
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, value: true });
      window.dispatchEvent(new Event('blur'));
      window.__skadiMultiplayer.pauseRendering(true);
    });
    const finished = await request.post(`${process.env.NJORD_MULTIPLAYER_URL}/finish`, {
      data: { matchId: original.state.currentMatchId },
    });
    await expect(finished).toBeOK();
    await expect.poll(async () => (await status(page)).ended).toBe(true);
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, value: false });
      window.dispatchEvent(new Event('focus'));
    });
    await expect
      .poll(async () => (await status(page)).state.connection?.presentationEpoch ?? 0)
      .toBeGreaterThan(original.state.connection?.presentationEpoch ?? 0);
    await idle(page);
    expect(await page.evaluate(() => window.__skadiMultiplayer.activity())).toMatchObject({
      generation,
      animations: 0,
      errors: [],
      presentation: { busy: false, pending: 0 },
    });
    await expect(
      canvasUi(page).getByRole('dialog', { name: 'Game results', exact: true })
    ).toBeVisible();
    await expect(
      canvasUi(page).getByRole('button', { name: 'Return to lobby', exact: true })
    ).toBeEnabled();
    expect(game.errors).toEqual([]);
  } finally {
    await game.close();
  }
});

test('SKADI-006: four players select every ambiguous chi option', async ({ browser, request }) => {
  test.setTimeout(600_000);
  for (const option of [0, 1, 2]) {
    const game = await table(browser, request, 'chi');
    try {
      const { pages, players } = game;
      const dealer = (await status(pages[0])).snapshot!.hand.at(-1)!;
      await discard(pages[0], dealer);
      await idle(pages[1]);
      await expect(
        canvasUi(pages[1]).getByRole('button', { name: 'Chi', exact: true })
      ).toBeVisible({
        timeout: 15000,
      });
      const offered = (await status(pages[1])).state.currentRound.actions.canDoChi!;
      const handBefore = (await inspect(pages[1]))
        .filter((tile) => tile.visible && tile.zone === 'hand' && tile.seat === 1)
        .sort((a, b) => a.position[2] - b.position[2])
        .map((tile) => tile.tileId);
      expect(offered.length).toBeGreaterThanOrEqual(3);
      await clickHud(pages[1], 'Chi');
      const options = canvasUi(pages[1]).getByRole('button', { name: /^Declare / });
      await pages[1].screenshot({ path: 'test-results/multiplayer-chi-options.png' });
      await test.info().attach('chi-client', {
        body: JSON.stringify({ current: await status(pages[1]), errors: game.errors }),
        contentType: 'application/json',
      });
      await expect(options).toHaveCount(offered.length);
      for (const control of (await hudControls(pages[1])).filter((entry) =>
        entry.id.startsWith('choice-')
      )) {
        expect(control.x).toBeGreaterThan(0);
        expect(control.x).toBeLessThan(640);
        expect(control.y).toBeGreaterThan(0);
        expect(control.y).toBeLessThan(480);
      }
      await clickHud(pages[1], /^Declare /, option);
      await expect(
        canvasUi(pages[1]).getByRole('button', { name: 'Show score differences', exact: true })
      ).toHaveAttribute('aria-pressed', 'false');
      await answerOthers(pages, 1);
      await expect
        .poll(async () => (await status(pages[1])).snapshot!.melds[players[1]]?.length ?? 0)
        .toBe(1);
      for (const page of pages) {
        await idle(page);
        const current = await status(page);
        const declarations = current.events.filter((event) => event.name === 'meldDeclared');
        expect(declarations).toHaveLength(1);
        expect(declarations[0].data).toMatchObject({
          player: players[1],
          meld: { type: 'chi', tileIds: [...offered[option], dealer] },
        });
        expect(current.snapshot!.melds[players[1]][0].tileIds).toEqual([
          ...offered[option],
          dealer,
        ]);
        const tiles = await inspect(page);
        expect(
          tiles.filter((tile) => tile.visible && tile.zone === 'meld' && tile.seat === 1)
        ).toHaveLength(3);
        assertRivers(tiles, current.state.currentRound.discards);
      }
      expect((await status(pages[1])).state.currentRound.canDiscard).toBe(true);
      const handAfter = (await inspect(pages[1]))
        .filter((tile) => tile.visible && tile.zone === 'hand' && tile.seat === 1)
        .sort((a, b) => a.position[2] - b.position[2]);
      expect(handAfter.map((tile) => tile.tileId)).toEqual(
        handBefore.filter((id) => !offered[option].includes(id))
      );
      for (let index = 1; index < handAfter.length; index++)
        expect(handAfter[index].position[2] - handAfter[index - 1].position[2]).toBeCloseTo(
          handAfter[1].position[2] - handAfter[0].position[2],
          4
        );
      const points = await pages[1].evaluate(
        async (ids) =>
          Promise.all(
            ids.map((tileId) => window.__skadiMultiplayer.point({ tileId, seat: 1, zone: 'meld' }))
          ),
        [dealer, ...offered[option]]
      );
      expect(points[0].x).toBeLessThan(points[1].x);
      expect(points[0].x).toBeLessThan(points[2].x);
      expect(game.errors).toEqual([]);
    } finally {
      await game.close();
    }
  }
});

test('SKADI-022: reloading a pending chi restores one discard and its declaration choices', async ({
  browser,
  request,
}) => {
  test.setTimeout(180_000);
  const game = await table(browser, request, 'chi');
  try {
    const { pages } = game;
    const dealerTile = (await status(pages[0])).snapshot!.hand.at(-1)!;
    const matchId = (await status(pages[1])).state.currentMatchId;
    await discard(pages[0], dealerTile);
    await idle(pages[1]);
    await expect(
      canvasUi(pages[1]).getByRole('button', { name: 'Chi', exact: true })
    ).toBeVisible();
    await pages[1].reload();
    await pages[1].waitForFunction(() => !!window.__skadiMultiplayer);
    await expect
      .poll(async () => !!(await status(pages[1])).snapshot, { timeout: 30_000 })
      .toBe(true);
    await idle(pages[1]);
    const restored = await status(pages[1]);
    expect(restored.state.currentMatchId).toBe(matchId);
    expect(restored.state.currentRound.discards[0]).toEqual([dealerTile]);
    assertRivers(await inspect(pages[1]), restored.state.currentRound.discards);
    expect(restored.state.currentRound.actions.canDoChi!.length).toBeGreaterThan(0);
    await clickHud(pages[1], 'Chi');
    await clickHud(pages[1], /^Declare /, 0);
    await answerOthers(pages, 1);
    for (const page of pages) {
      await idle(page);
      expect(
        (await inspect(page)).filter(
          (tile) => tile.visible && tile.zone === 'meld' && tile.seat === 1
        )
      ).toHaveLength(3);
    }
    await pages[1].reload();
    await pages[1].waitForFunction(() => !!window.__skadiMultiplayer);
    await expect
      .poll(async () => !!(await status(pages[1])).snapshot, { timeout: 30_000 })
      .toBe(true);
    await idle(pages[1]);
    const afterCall = (await status(pages[1])).state.currentRound;
    expect(afterCall.melds[1]).toHaveLength(1);
    expect(afterCall.hand).toHaveLength(11);
    expect(afterCall.canDiscard).toBe(true);
    const generation = await pages[1].evaluate(
      () => window.__skadiMultiplayer.activity().generation
    );
    const epoch = (await status(pages[1])).state.connection?.presentationEpoch ?? 0;
    await pages[1].evaluate(() => {
      window.__skadiMultiplayer.watchDraws();
      Object.defineProperty(document, 'hidden', { configurable: true, value: true });
      window.dispatchEvent(new Event('blur'));
      Object.defineProperty(document, 'hidden', { configurable: true, value: false });
      window.dispatchEvent(new Event('focus'));
    });
    await expect
      .poll(async () => (await status(pages[1])).state.connection?.presentationEpoch ?? 0)
      .toBeGreaterThan(epoch);
    await idle(pages[1]);
    expect(await pages[1].evaluate(() => window.__skadiMultiplayer.activity().generation)).toBe(
      generation
    );
    expect(
      await pages[1].evaluate(() =>
        window.__skadiMultiplayer
          .drawEvents()
          .filter((event) => event.kind === 'announcement-start' || event.kind === 'draw')
      )
    ).toEqual([]);
    await discard(pages[1], afterCall.hand.at(-1)!);
    expect(game.errors).toEqual([]);
  } finally {
    await game.close();
  }
});

for (const touchMode of [false, true])
  test(`table right-click discards the draw or passes only in mouse mode (touch=${touchMode})`, async ({
    browser,
    request,
  }) => {
    test.setTimeout(120_000);
    const game = await table(
      browser,
      request,
      'pon',
      'table-mouse',
      false,
      undefined,
      undefined,
      touchMode
    );
    try {
      const [dealer, caller] = game.pages;
      await idle(dealer);
      expect(await dealer.evaluate(() => matchMedia('(pointer: coarse)').matches)).toBe(touchMode);
      const before = await status(dealer);
      const drawn = before.snapshot!.drawnTile!.tile;
      const other = before.state.currentRound.hand.find((tile) => tile !== drawn)!;
      const point = await dealer.evaluate(
        (tileId) => window.__skadiMultiplayer.point({ tileId, seat: 0, zone: 'hand' }),
        other
      );
      await dealer.mouse.click(point.x, point.y, { button: 'right', clickCount: 2 });
      if (touchMode) {
        await idle(dealer);
        const after = await status(dealer);
        expect(after.state.currentRound.hand).toEqual(before.state.currentRound.hand);
        expect(after.state.currentRound.canDiscard).toBe(true);
        expect(after.snapshot!.discards[game.players[0]] ?? []).toEqual([]);
        await discard(dealer, other);
      } else {
        await expect
          .poll(async () => (await status(dealer)).snapshot!.discards[game.players[0]])
          .toEqual([drawn]);
        await idle(caller);
        await expect(
          canvasUi(caller).getByRole('button', { name: 'Pon', exact: true })
        ).toBeEnabled();
        const waiting = await status(caller);
        const passPoint = await caller.evaluate(
          (tileId) => window.__skadiMultiplayer.point({ tileId, seat: 1, zone: 'hand' }),
          waiting.state.currentRound.hand[0]
        );
        await caller.mouse.click(passPoint.x, passPoint.y, { button: 'right' });
        await answerOthers(game.pages, 1);
        await expect
          .poll(async () => (await status(caller)).request?.type)
          .toBe('egress_tileTaken');
        expect((await status(caller)).snapshot!.melds[game.players[1]] ?? []).toEqual([]);
      }
      await expect
        .poll(
          async () =>
            (await status(caller)).events.filter((event) => event.name === 'tileDiscarded').at(-1)
              ?.data
        )
        .toMatchObject({ status: { isTsumogiri: !touchMode } });
      const receivedDiscard = (await status(caller)).events
        .filter((event) => event.name === 'tileDiscarded')
        .at(-1)!.data as ActionEgressTileDiscarded;
      expect(Object.keys(receivedDiscard.status).sort()).toEqual(
        [
          'discardedTile',
          'isTsumogiri',
          'isRiichi',
          'isFuriten',
          'canRon',
          'canKan',
          'canPon',
          'canChi',
        ].sort()
      );
      expect(game.errors).toEqual([]);
    } finally {
      await game.close();
    }
  });

test('Pon without a yaku preserves the decision after an unavailable Ron and allows a discard', async ({
  browser,
  request,
}) => {
  test.setTimeout(180_000);
  const game = await table(browser, request, 'pon-no-yaku');
  const page = game.pages[1];
  const actor = game.players[1];
  const ui = canvasUi(page);
  try {
    await discard(game.pages[0], (await status(game.pages[0])).snapshot!.hand.at(-1)!);
    await idle(page);
    const pon = ui.getByRole('button', { name: 'Pon', exact: true });
    const ron = ui.getByRole('button', { name: 'Ron', exact: true });
    const badge = ui.getByRole('status', { name: 'Furiten', exact: true });
    await expect(pon).toBeEnabled();
    await expect(ron).not.toBeVisible();
    await expect(badge).toBeVisible();
    const before = await status(page);
    expect(before.request).toMatchObject({
      type: 'egress_tileDiscarded',
      status: { canRon: false, isFuriten: true },
    });
    await play(page, { type: 'declareRon', player: actor });
    const ignored = await status(page);
    expect(ignored.state.currentRound).toEqual(before.state.currentRound);
    await expect(pon).toBeEnabled();
    await pon.click();
    await answerOthers(game.pages, 1);
    await expect
      .poll(async () => (await status(page)).snapshot?.melds[actor]?.[0]?.type)
      .toBe('pon');
    await idle(page);
    const called = await status(page);
    if (called.request?.type !== 'meldDeclared')
      throw new Error('Expected post-Pon discard request');
    expect(called.state.currentRound.canDiscard).toBe(true);
    await expect(badge).toBeVisible();
    const pair = called.state.currentRound.hand.filter((tile) => Math.floor(tile / 4) === 28);
    expect(called.request?.discardWaits?.[pair[0]]).toEqual([{ tileType: 28, han: 0 }]);
    await expect(ron).not.toBeVisible();
    await discard(page, pair[0]);
    await expect
      .poll(async () => (await status(page)).snapshot?.discards[actor])
      .toContain(pair[0]);
    expect(game.errors).toEqual([]);
  } finally {
    await game.close();
  }
});

for (const scenario of ['pon', 'daiminkan', 'ankan', 'shominkan'] as const) {
  test(`SKADI-007: ${scenario} declaration, replacement draw and meld placement`, async ({
    browser,
    request,
  }) => {
    test.setTimeout(180_000);
    const game = await table(browser, request, scenario);
    try {
      const wallBefore = (await status(game.pages[0])).snapshot!.tilesRemaining!;
      expect(wallBefore).toBeGreaterThan(0);
      const actor = scenario === 'pon' || scenario === 'daiminkan' ? 1 : 0;
      if (actor === 1)
        await discard(game.pages[0], (await status(game.pages[0])).snapshot!.hand.at(-1)!);
      const page = game.pages[actor];
      const label = scenario === 'pon' ? 'Pon' : 'Kan';
      await expect(canvasUi(page).getByRole('button', { name: label, exact: true })).toBeVisible();
      if (scenario !== 'pon')
        for (const client of game.pages)
          await client.evaluate(() => window.__skadiMultiplayer.watchDraws());
      await clickHud(page, label);
      await answerOthers(game.pages, actor);
      const actorId = game.players[actor];
      await expect
        .poll(async () => (await status(page)).snapshot!.melds[actorId]?.at(-1)?.type)
        .toBe(scenario);
      for (const client of game.pages) {
        await idle(client);
        const data = await status(client);
        if (scenario !== 'pon') {
          const count = scenario === 'ankan' ? 2 : 1;
          expect(data.snapshot!.indicators).toHaveLength(count);
          expect(data.state.currentRound.doraIndicators).toEqual(data.snapshot!.indicators);
        }
        expect(data.state.currentRound.tilesRemaining).toBe(data.snapshot!.tilesRemaining);
        expect(data.snapshot!.tilesRemaining).toBe(wallBefore - (scenario === 'pon' ? 0 : 1));
        if (scenario !== 'pon') {
          const events = await client.evaluate(() => window.__skadiMultiplayer.drawEvents());
          assertDrawSequence(events, wallBefore - 1, true);
        }
        const meld = data.snapshot!.melds[actorId][0];
        const tiles = (await inspect(client)).filter(
          (tile) => tile.visible && tile.zone === 'meld' && tile.seat === actor
        );
        expect(tiles.map((tile) => tile.tileId).sort((a, b) => a - b)).toEqual(
          [...meld.tileIds].sort((a, b) => a - b)
        );
        expect(tiles.length).toBe(scenario === 'pon' ? 3 : 4);
        for (const tile of tiles) {
          const [x, y, z] = tile.worldPosition;
          const angle = (actor * Math.PI) / 2;
          const facingX = Math.cos(angle) * x + Math.sin(angle) * z;
          const facingZ = -Math.sin(angle) * x + Math.cos(angle) * z;
          expect(facingX).toBeGreaterThan(25);
          expect(facingX).toBeLessThan(38);
          expect(facingZ).toBeGreaterThan(15);
          expect(facingZ).toBeLessThan(38);
          expect(y).toBeGreaterThan(0);
          expect(y).toBeLessThan(10);
        }
      }
      await page.screenshot({ path: 'test-results/multiplayer-' + scenario + '.png' });
      const current = await status(page);
      expect(current.state.currentRound.canDiscard).toBe(true);
      // A kan requires exactly one replacement draw, rather than an extra meld-discard window.
      if (scenario !== 'pon') expect(current.request?.type).toBe('egress_tileTaken');
      await discard(page, current.snapshot!.hand.at(-1)!);
      if (scenario !== 'pon')
        for (const client of game.pages) {
          await expect.poll(async () => (await status(client)).snapshot!.indicators.length).toBe(2);
          await idle(client);
          expect((await status(client)).state.currentRound.doraIndicators).toHaveLength(2);
        }
      expect(game.errors).toEqual([]);
    } finally {
      await game.close();
    }
  });
}

for (const scenario of ['ankan', 'shominkan'] as const) {
  test(`${scenario} remains available with automatic meld passing, including after reconnect`, async ({
    browser,
    request,
  }) => {
    test.setTimeout(150000);
    const game = await table(
      browser,
      request,
      scenario,
      `own-kan-pass-${scenario}`,
      false,
      { turnMs: 120000 },
      undefined,
      false,
      (clientPage) => clientPage.clock.install()
    );
    try {
      const page = game.pages[0];
      const kan = canvasUi(page).getByRole('button', { name: 'Kan', exact: true });
      const original = await status(page);
      await expect(kan).toBeVisible();
      await clickHud(page, 'Automatic pass of melds');
      await expect.poll(async () => (await status(page)).state.automation?.passMelds).toBe(true);
      // The former client hid the button immediately, then cleared the offer
      // after its one-second automatic reaction delay.
      await pauseSkadiTime(page);
      await advanceSkadiTime(page, 1400);
      await expect(kan).toBeVisible();
      expect((await status(page)).request?.requestId).toBe(original.request?.requestId);
      await page.clock.resume();
      await page.reload();
      await page.waitForFunction(() => !!window.__skadiMultiplayer);
      await idle(page);
      expect((await status(page)).state.automation?.passMelds).toBe(true);
      await expect(kan).toBeVisible();
      await clickHud(page, 'Kan');
      await answerOthers(game.pages, 0);
      await expect
        .poll(async () => (await status(page)).snapshot!.melds[game.players[0]].at(-1)?.type)
        .toBe(scenario);
      for (const client of game.pages) {
        await idle(client);
        const current = await status(client);
        expect(current.snapshot!.tilesRemaining).toBe(original.snapshot!.tilesRemaining! - 1);
        expect(current.snapshot!.melds[game.players[0]].at(-1)?.type).toBe(scenario);
      }
      expect(game.errors).toEqual([]);
    } finally {
      await game.close();
    }
  });
}

test('automatic meld passing still skips chi, pon and open kan', async ({ browser, request }) => {
  test.setTimeout(180000);
  for (const scenario of ['chi', 'pon', 'daiminkan'] as const) {
    const game = await table(browser, request, scenario, `discard-call-pass-${scenario}`, false, {
      turnMs: 120000,
    });
    try {
      const caller = game.pages[1];
      await clickHud(caller, 'Automatic pass of melds');
      await expect.poll(async () => (await status(caller)).state.automation?.passMelds).toBe(true);
      await discard(game.pages[0], (await status(game.pages[0])).snapshot!.hand.at(-1)!);
      await answerOthers(game.pages, 1);
      await expect.poll(async () => (await status(caller)).request?.type).toBe('egress_tileTaken');
      expect((await status(caller)).snapshot!.melds[game.players[1]] ?? []).toEqual([]);
      expect(game.errors).toEqual([]);
    } finally {
      await game.close();
    }
  }
});

for (const scenario of ['riichi', 'ron', 'tsumo'] as const) {
  test(`SKADI-008: ${scenario} declaration reaches all four players`, async ({
    browser,
    request,
  }) => {
    test.setTimeout(scenario === 'riichi' ? 300_000 : 180_000);
    const game = await table(browser, request, scenario);
    try {
      const { pages, players } = game;
      if (scenario === 'riichi') {
        const initial = await status(pages[0]);
        if (
          initial.request?.type !== 'egress_tileTaken' ||
          typeof initial.request.status.canRiichi !== 'object'
        )
          throw new Error('Missing riichi choices');
        const choices = initial.request.status.canRiichi;
        const tile = Number(Object.keys(choices)[0]);
        await clickHud(pages[0], 'Riichi');
        const invalid = initial.snapshot!.hand.find((id) => !Object.hasOwn(choices, id))!;
        const badPoint = await pages[0].evaluate(
          (query) => window.__skadiMultiplayer.point(query),
          { tileId: invalid, seat: 0, zone: 'hand' }
        );
        await pages[0].mouse.click(badPoint.x, badPoint.y);
        expect((await status(pages[0])).state.currentRound.hand).toContain(invalid);
        await discard(pages[0], tile);
        await expect
          .poll(async () => (await status(pages[0])).snapshot!.riichi[players[0]])
          .toBe(1);
        for (const page of pages) {
          await idle(page);
          const river = (await inspect(page)).find(
            (item) =>
              item.visible && item.seat === 0 && item.zone === 'discard' && item.tileId === tile
          )!;
          expect(Math.abs(river.rotation[1] - Math.PI / 2)).toBeLessThan(0.06);
        }
        await answerOthers(pages, 0);
        for (const seat of [1, 2, 3]) {
          await expect
            .poll(async () => (await status(pages[seat])).request?.type)
            .toBe('egress_tileTaken');
          const draw = (await status(pages[seat])).request as ActionEgressTileTaken;
          await discard(pages[seat], draw.status.takenTile);
          await answerOthers(pages, seat);
        }
        // No tile click on the riichi player's next turn: the normal client must send it.
        await pages[0].bringToFront();
        await expect
          .poll(async () => (await status(pages[0])).snapshot!.discards[players[0]].length, {
            timeout: 30_000,
          })
          .toBe(2);
        const after = await status(pages[0]);
        const draw = after.events.filter((event) => event.name === 'tileTaken').at(-1)!
          .data as ActionEgressTileTaken;
        expect(draw.status.canTsumo).toBe(false);
        expect(
          draw.status.canAnkan === false ||
            (Array.isArray(draw.status.canAnkan) && draw.status.canAnkan.length === 0)
        ).toBe(true);
        expect(after.snapshot!.discards[players[0]].at(-1)).toBe(draw.status.takenTile);
      } else {
        const actor = scenario === 'ron' ? 1 : 0;
        if (scenario === 'ron')
          await discard(pages[0], (await status(pages[0])).snapshot!.hand.at(-1)!);
        await expect(
          canvasUi(pages[actor]).getByRole('button', {
            name: scenario === 'ron' ? 'Ron' : 'Tsumo',
            exact: true,
          })
        ).toBeVisible();
        await clickHud(pages[actor], scenario === 'ron' ? 'Ron' : 'Tsumo');
        await answerOthers(pages, actor);
        const renderedResults = (page: (typeof pages)[number]) =>
          page.evaluate(
            async (paths) => {
              const { res } = await import(paths.resources);
              const { inspectRoundResults } = await import(paths.inspection);
              return inspectRoundResults(res.mat.table.getScene());
            },
            {
              resources: '/app/gui/scene/resources.ts',
              inspection: '/app/testing/sceneInspection.ts',
            }
          );
        // Each player reviews their own sequence within its five-second windows.
        await Promise.all(
          pages.map(async (page) => {
            await expect
              .poll(async () => (await renderedResults(page)).visible, { timeout: 15_000 })
              .toBe(true);
            await expect(
              canvasUi(page).getByRole('button', { name: 'Continue', exact: true })
            ).toBeEnabled({
              timeout: 15000,
            });
            const result = (await status(page)).state.currentGame.roundConfirmationScreen!;
            const outcome = result.status;
            expect(outcome.type).toBe(scenario);
            const wins =
              outcome.type === 'ron' ? outcome.wins : outcome.type === 'tsumo' ? [outcome] : [];
            const drawn = await renderedResults(page);
            for (const win of wins) {
              expect(Object.keys(win.yaku).length).toBeGreaterThan(0);
              const heading = drawn.texts[`round-yaku-${win.winnerId}-winner`];
              if (win.han === 0) expect(heading).toMatch(/yakuman/i);
              else expect(heading).toContain(`${win.han} han · ${win.fu} fu`);
              for (const [id, han] of Object.entries(win.yaku)) {
                const value =
                  win.han === 0 && han >= 13
                    ? han === 13
                      ? 'Yakuman'
                      : `${han / 13} × yakuman`
                    : `${han} han`;
                expect(drawn.texts[`round-yaku-${win.winnerId}-${id}-value`]).toBe(value);
                expect(drawn.texts[`round-yaku-${win.winnerId}-${id}-name`]).toBeTruthy();
                expect(drawn.texts[`round-yaku-${win.winnerId}-${id}-name`]).not.toMatch(/^Yaku /);
              }
            }
            await clickHud(page, 'Continue');
            await expect(
              canvasUi(page).getByRole('button', { name: 'Continue to next round', exact: true })
            ).toBeEnabled();
            expect((await hudControls(page)).map((control) => control.id)).toEqual(['confirm']);
            const payments = await renderedResults(page);
            const current = await status(page);
            for (const id of players) {
              const row = result.settlement.scores[id];
              expect(row.after).toBe(current.snapshot!.scores[id]);
              expect(payments.texts[`round-result-${id}-2`]).toBe(
                `${row.change > 0 ? '+' : ''}${row.change.toLocaleString('en-US')}`
              );
              expect(payments.texts[`round-result-score-${id}`]).toBe(
                row.after.toLocaleString('en-US')
              );
            }
            await canvasUi(page)
              .getByRole('button', { name: 'Continue to next round', exact: true })
              .press('Enter');
          })
        );
        await expect
          .poll(async () => (await status(pages[0])).state.currentGame.roundConfirmationScreen)
          .toBeUndefined();
      }
      expect(game.errors).toEqual([]);
    } finally {
      await game.close();
    }
  });
}

test('SKADI-009: four thoughtful players complete a seeded scored session', async ({
  browser,
  request,
}) => {
  test.setTimeout(1_800_000);
  const game = await table(browser, request, undefined, 'multiplayer-2026', true);
  await Promise.all(
    game.pages.map((page) => page.evaluate(() => window.__skadiMultiplayer.pauseRendering(true)))
  );
  const seen = new Set<number>();
  const outcomes: Round[] = [];
  let moves = 0;
  try {
    while (moves < 10000) {
      const all = await Promise.all(game.pages.map(status));
      if (all.every((current) => current.ended)) break;
      let acted = false;
      for (const [seat, current] of all.entries()) {
        const action = current.request;
        if (!action?.requestId || seen.has(action.requestId) || !current.snapshot) continue;
        seen.add(action.requestId);
        const player = game.players[seat];
        if (action.type === 'egress_endOfRoundConfirmation' && seat === 0) {
          outcomes.push(action.status);
          console.log(
            'Session round completed',
            outcomes.length,
            action.status.type,
            'actions',
            moves
          );
          for (const page of game.pages) {
            await page.evaluate(() => window.__skadiMultiplayer.pauseRendering(false));
            await idle(page);
            const state = (await status(page)).state;
            expect(state.currentGame.roundConfirmationScreen).toBeDefined();
            expect(
              (await inspect(page)).filter(
                (tile) => tile.visible && ['hand', 'meld', 'discard'].includes(tile.zone)
              )
            ).toEqual([]);
            await page.evaluate(() => window.__skadiMultiplayer.pauseRendering(true));
          }
        }
        const data = current.snapshot;
        const decision = await request.post(`${process.env.NJORD_MULTIPLAYER_URL}/decision`, {
          data: {
            player,
            action,
            view: {
              hand: data.hand,
              melds: data.melds[player] ?? [],
              visible: [
                ...Object.values(data.discards).flat(),
                ...Object.values(data.melds)
                  .flat()
                  .flatMap((meld) => meld.tileIds),
              ],
              seat: (seat - (data.currentRound % 4) + 4) % 4,
              round: data.currentRound,
              riichi: data.riichi[player] !== undefined,
            },
          },
        });
        expect(decision.ok()).toBe(true);
        await play(game.pages[seat], (await decision.json()) as PlayerIngressReaction);
        moves++;
        acted = true;
      }
      if (!acted)
        await expect
          .poll(
            async () => {
              const next = await Promise.all(game.pages.map(status));
              return next.some(
                (current) =>
                  current.ended ||
                  (current.request?.requestId && !seen.has(current.request.requestId))
              );
            },
            { timeout: 30_000 }
          )
          .toBe(true);
    }
    expect(moves).toBeLessThan(10000);
    expect(outcomes.length).toBeGreaterThanOrEqual(8);
    expect(outcomes.some((round) => round.type === 'ron' || round.type === 'tsumo')).toBe(true);
    for (const outcome of outcomes) {
      const wins =
        outcome.type === 'ron' ? outcome.wins : outcome.type === 'tsumo' ? [outcome] : [];
      // RRS reserves 53–55 for dora bonuses; a winning hand needs a non-bonus yaku.
      for (const win of wins)
        expect(
          Object.entries(win.yaku).some(
            ([yaku, han]) => Number(yaku) >= 0 && Number(yaku) < 53 && han > 0
          )
        ).toBe(true);
    }
    const scores = (await status(game.pages[0])).state.currentGame.scores;
    expect(Object.values(scores).reduce((sum, score) => sum + score, 0)).toBe(100000);
    for (const page of game.pages)
      expect((await status(page)).events.some((event) => event.name === 'finalDataReady')).toBe(
        true
      );
    await test.info().attach('scored-session', {
      body: JSON.stringify({ moves, scores, outcomes }),
      contentType: 'application/json',
    });
    expect(game.errors).toEqual([]);
  } finally {
    await game.close();
  }
});

test('SKADI-010: exhaustive draw, three discard rows and overflow in the third row', async ({
  browser,
  request,
}) => {
  test.setTimeout(180_000);
  const game = await table(browser, request, 'draw');
  const seen = new Set<number>();
  let checkedOverflow = false;
  try {
    for (let move = 0; move < 100; move++) {
      const all = await Promise.all(game.pages.map(status));
      if (all.every((current) => current.state.currentGame.roundConfirmationScreen)) break;
      // Inspect the long rivers while the round is still on the table. Results clear them.
      if (!checkedOverflow && all[0].state.currentRound.discards[0].length > 18) {
        for (const page of game.pages) {
          await idle(page);
          const current = await status(page);
          expect(current.state.currentGame.roundConfirmationScreen).toBeUndefined();
          expect(current.state.currentRound.discards[0].length).toBeGreaterThan(18);
          assertRivers(await inspect(page), current.state.currentRound.discards);
        }
        checkedOverflow = true;
      }
      let acted = false;
      for (const [seat, current] of all.entries()) {
        const action = current.request;
        if (
          !action?.requestId ||
          seen.has(action.requestId) ||
          action.type === 'egress_endOfRoundConfirmation'
        )
          continue;
        seen.add(action.requestId);
        const player = game.players[seat];
        if (action.type === 'egress_tileTaken')
          await play(game.pages[seat], {
            type: 'discardTile',
            player,
            tile: action.status.takenTile,
          });
        else if (
          action.type === 'egress_tileDiscarded' ||
          action.type === 'egress_ankanDeclared' ||
          action.type === 'egress_shominkanDeclared'
        )
          await play(game.pages[seat], { type: 'pass', player });
        acted = true;
      }
      if (!acted)
        await expect
          .poll(async () =>
            (await Promise.all(game.pages.map(status))).some(
              (current) =>
                !!current.state.currentGame.roundConfirmationScreen ||
                (current.request?.requestId && !seen.has(current.request.requestId))
            )
          )
          .toBe(true);
    }
    expect(checkedOverflow).toBe(true);
    for (const page of game.pages) {
      await idle(page);
      const current = await status(page);
      expect(current.state.currentGame.roundConfirmationScreen?.status.type).toBe('draw');
      expect(current.state.currentRound.discards[0].length).toBeGreaterThan(18);
      expect(
        (await inspect(page)).filter((tile) => tile.visible && tile.zone === 'discard')
      ).toEqual([]);
    }
    expect(game.errors).toEqual([]);
  } finally {
    await game.close();
  }
});

test('SKADI-031: registered Pantheon events are playable lobbies and completed sessions retain their history', async ({
  browser,
  request,
}) => {
  test.setTimeout(180_000);
  const { createPantheonEvent } = await import('./utils/pantheon-event');
  const people = await createTestAccounts(request, 5);
  const context = await addonContext(browser);
  const outsider = await addonContext(browser);
  try {
    const setupContext = await addonContext(browser);
    const setup = await setupContext.newPage();
    const event = await createPantheonEvent(setup, people.slice(0, 4), {
      startPoints: 35000,
      withAkadora: false,
      turnDuration: '30+10',
      tonpuusen: true,
      delayedKanDora: true,
    });
    await setupContext.close();
    const login = async (
      page: import('@playwright/test').Page,
      person: (typeof people)[number]
    ) => {
      await page.goto(process.env.SKADI_URL!);
      await chooseLogin(page);
      await authUi(page).getByLabel('Email', { exact: true }).fill(person.email);
      await authUi(page).getByLabel('Password', { exact: true }).fill(person.password);
      await authUi(page).getByRole('button', { name: 'Log in', exact: true }).click();
      await expect(
        canvasUi(page).getByRole('button', { name: 'Common lobby', exact: true })
      ).toBeVisible();
    };
    const page = await context.newPage();
    const received: Array<[string, unknown]> = [];
    observeSkadiSocket(page, { received: (incoming) => received.push(...incoming) });
    await login(page, people[0]);
    const storeModule = await skadiStoreModule(page);
    await canvasUi(page).getByRole('button', { name: 'Event lobbies', exact: true }).click();
    await canvasUi(page).getByRole('button', { name: event.title, exact: true }).click();
    await expect(canvasUi(page).getByRole('button', { name: 'Play with AI' })).toHaveCount(0);
    try {
      await expect
        .poll(() =>
          page.evaluate(async (path) => {
            const { store } = await import(path);
            return store.redux.getState().lobby?.current;
          }, storeModule)
        )
        .toBe(event.id);
    } catch (error) {
      await test.info().attach('lobby-diagnostic', {
        body: JSON.stringify({
          received,
          state: await page.evaluate(async (path) => {
            const { store } = await import(path);
            const state = store.redux.getState();
            return {
              lobby: state.lobby,
              error: state.lobbyEnterError,
              player: state.auth?.playerId,
              listeners: state.listenersAlreadySetUp,
            };
          }, storeModule),
        }),
        contentType: 'application/json',
      });
      throw error;
    }
    await canvasUi(page).getByRole('button', { name: 'Lobby rules', exact: true }).click();
    const lobbyRules = await canvasUi(page).all();
    expect(lobbyRules.find((c) => c.name === 'lobby-rules-title')?.text).toBe('Lobby rules');
    for (const [index, value] of [
      [0, 'Tonpuusen (East only)'],
      [1, '35,000'],
      [14, '—'],
      [19, '30 + 10'],
      [22, '✓'],
    ] as const)
      expect(lobbyRules.find((c) => c.name === `lobby-rule-value-${index}`)?.text).toBe(value);
    await page.screenshot({ path: test.info().outputPath('event-lobby-effective-rules.png') });
    await canvasUi(page).getByRole('button', { name: 'Go back', exact: true }).click();
    await expect(
      canvasUi(page).getByRole('button', { name: 'Join match', exact: true })
    ).toBeVisible();
    const unregistered = await outsider.newPage();
    await login(unregistered, people[4]);
    const outsiderStore = await skadiStoreModule(unregistered);
    await expect(
      canvasUi(unregistered).getByRole('button', { name: 'Event lobbies', exact: true })
    ).toBeDisabled();
    await expect(
      canvasUi(unregistered).getByRole('button', { name: event.title, exact: true })
    ).toHaveCount(0);
    await canvasUi(unregistered).getByRole('button', { name: 'Common lobby', exact: true }).click();
    // Complete entry first: its acknowledgement clears any earlier lobby error.
    await expect
      .poll(() =>
        unregistered.evaluate(async (path) => {
          const { store } = await import(path);
          return store.redux.getState().lobby?.current;
        }, outsiderStore)
      )
      .toBe(0);
    await unregistered.evaluate(
      async ({ path, lobby }) => {
        const { store } = await import(path);
        store.dispatch({ type: 'EGRESS_ENTER_LOBBY', payload: { lobby } });
      },
      { path: outsiderStore, lobby: event.id }
    );
    // Historical access errors are HTTP 500 reads, so eight retries can take 12.75 seconds.
    await expect
      .poll(
        () =>
          unregistered.evaluate(async (path) => {
            const { store } = await import(path);
            return store.redux.getState().lobbyEnterError;
          }, outsiderStore),
        { timeout: 30_000 }
      )
      .toBeTruthy();
    await expect(canvasUi(unregistered).getByRole('alert')).toContainText('active registration');
    await canvasUi(page).getByRole('button', { name: 'Back', exact: true }).click();
    await canvasUi(page).getByRole('button', { name: 'Back', exact: true }).click();
    await canvasUi(page).getByRole('button', { name: 'Common lobby', exact: true }).click();
    await expect(canvasUi(page).getByRole('button', { name: 'Play with AI' })).toBeVisible();

    const finished = await request.post(`${process.env.NJORD_MULTIPLAYER_URL}/completeEvent`, {
      data: { eventId: event.id, players: people.slice(0, 4).map((person) => person.id) },
      timeout: 90_000,
    });
    expect(await finished.text()).not.toContain('error');
    await expect(finished).toBeOK();
    const result = await finished.json();
    expect(result.recorded).toBe(true);
    expect(result.rounds).toBeGreaterThan(0);
    const game = await request.post(`${process.env.MIMIR_URL}/v2/common.Mimir/GetGame`, {
      data: { sessionHash: result.sessionHash },
    });
    await expect(game).toBeOK();
    const stored = (await game.json()).game;
    expect(stored.replayLink).toBe(result.replayLink);
    const replayFile = await request.get(
      new URL(`/replays/${result.matchId}.json`, process.env.SKADI_URL).href
    );
    await expect(replayFile).toBeOK();
    expect(stored.rounds).toHaveLength(result.rounds);
    expect(stored.finalResults).toHaveLength(4);
    for (const row of stored.finalResults) expect(row.score).toBe(result.scores[row.playerId]);
    const authorized = await request.post(`${process.env.FREY_URL}/v2/common.Frey/Authorize`, {
      data: { email: people[0].email, password: people[0].password },
    });
    await expect(authorized).toBeOK();
    const credentials = await authorized.json();
    const history = await request.post(
      `${process.env.MIMIR_URL}/v2/common.Mimir/GetPantheonSessionHistory`,
      {
        headers: {
          'X-Current-Person-Id': String(people[0].id),
          'X-Auth-Token': credentials.authToken,
        },
        data: { sessionHash: result.sessionHash },
      }
    );
    await expect(history).toBeOK();
    const archive = JSON.parse((await history.json()).history);
    expect(archive.version).toBe(1);
    const dealt = archive.entries.find((entry: { state?: { ruleset?: unknown } }) => entry.state);
    expect(dealt.state.ruleset).toMatchObject({
      startPoints: 35000,
      tonpuusen: true,
      akadora: false,
      turnDuration: 'TURN_DURATION_30_10',
      delayedKanDora: true,
    });
    expect(archive.entries.some((entry: { state?: unknown }) => entry.state)).toBe(true);
    expect(
      archive.entries.some(
        (entry: { reaction?: { type: string } }) => entry.reaction?.type === 'discardTile'
      )
    ).toBe(true);
    const common = await request.post(`${process.env.NJORD_MULTIPLAYER_URL}/completeEvent`, {
      data: { eventId: 0, players: people.slice(0, 4).map((person) => person.id) },
      timeout: 90_000,
    });
    await expect(common).toBeOK();
    expect((await common.json()).recorded).toBe(false);
    const listing = await request.post(`${process.env.MIMIR_URL}/v2/common.Mimir/GetLastGames`, {
      data: { eventIdList: [event.id], limit: 10, offset: 0 },
    });
    await expect(listing).toBeOK();
    expect((await listing.json()).totalGames).toBe(1);
  } finally {
    await context.close();
    await outsider.close();
  }
});

test('Skadi customization: all four players see selected sticks and automatic win effects while backs remain local', async ({
  browser,
  request,
}) => {
  test.setTimeout(180_000);
  const game = await table(browser, request, 'tsumo', 'cosmetic-win', false, {
    turnMs: 120_000,
    reserveMs: 20_000,
    roundResultsMs: 120_000,
  });
  try {
    const models = ['fish', 'wand', 'feather', 'drumstick'] as const;
    const backs = ['cedar', 'obsidian', 'porcelain', 'glacier'];
    for (let seat = 0; seat < 4; seat++)
      await game.pages[seat].evaluate((choice) => window.__skadiMultiplayer.customize(choice), {
        riichiStick: models[seat],
        tileBack: backs[seat],
      });
    for (let seat = 0; seat < 4; seat++) {
      await expect
        .poll(
          async () =>
            (await status(game.pages[seat])).state.cosmetics?.[game.players[0]]?.riichiStick
        )
        .toBe('fish');
      await idle(game.pages[seat]);
      const visuals = await game.pages[seat].evaluate(() => window.__skadiMultiplayer.cosmetics());
      expect(visuals.sticks).toEqual(models);
      expect(visuals.back).toBe(backs[seat]);
      const shared = (await status(game.pages[seat])).state.cosmetics!;
      expect(Object.values(shared).every((choice) => !('tileBack' in choice))).toBe(true);
    }
    await play(game.pages[0], { type: 'declareTsumo', player: game.players[0] });
    await Promise.all(
      game.pages.map((page) =>
        expect
          .poll(() => page.evaluate(() => window.__skadiMultiplayer.cosmetics().effects))
          .toContain('aurora')
      )
    );
    await game.pages[0].reload();
    await game.pages[0].waitForFunction(() => !!window.__skadiMultiplayer);
    await expect
      .poll(
        async () => (await status(game.pages[0])).state.cosmetics?.[game.players[0]]?.riichiStick
      )
      .toBe('fish');
    await idle(game.pages[0]);
    expect(
      await game.pages[0].evaluate(() => window.__skadiMultiplayer.cosmetics().effects)
    ).toEqual([]);
    expect(game.errors).toEqual([]);
  } finally {
    await game.close();
  }
});

test('SK-02: match automation converges across two windows and recovery', async ({
  browser,
  request,
}) => {
  test.setTimeout(120_000);
  const game = await table(browser, request, undefined, 'automation-handoff', false, {
    turnMs: 120_000,
  });
  const second = await game.pages[0].context().newPage();
  const options = (page: typeof second) =>
    page.evaluate(() => (window.__skadiMultiplayer.state().state as any).automation);
  try {
    await second.goto(game.pages[0].url());
    await second.waitForFunction(() => !!window.__skadiMultiplayer);
    await expect
      .poll(() => options(second))
      .toEqual({ sortHand: true, win: false, passMelds: false, drawDiscard: false });
    const toggle = (page: typeof second, key: string) =>
      clickHud(page, key === 'win' ? 'Automatic winning' : 'Automatic pass of melds');
    await toggle(game.pages[0], 'passMelds');
    await expect.poll(() => options(second)).toMatchObject({ passMelds: true });
    await toggle(second, 'win');
    await expect.poll(() => options(game.pages[0])).toMatchObject({ passMelds: true, win: true });
    await second.reload();
    await second.waitForFunction(() => !!window.__skadiMultiplayer);
    await expect.poll(() => options(second)).toMatchObject({ passMelds: true, win: true });
    expect(await options(game.pages[1])).toMatchObject({ passMelds: false, win: false });
  } finally {
    await second.close();
    await game.close();
  }
});
