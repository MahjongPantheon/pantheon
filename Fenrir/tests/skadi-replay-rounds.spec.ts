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
import { type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import type { ReplayGame } from '../../Common/replay/model';
import { canvasUi, expect } from './utils/skadi-canvas';
import { withScreenshotsOnTestFail } from './utils/screenshots';
import { replayIdle } from './utils/skadi-replay';
import { advanceSkadiTime, pauseSkadiTime } from './utils/skadi-clock';

withScreenshotsOnTestFail();
test.use({ viewport: { width: 960, height: 720 } });

const replay = JSON.parse(
  readFileSync(new URL('../../Common/replay/testdata/usual.json', import.meta.url), 'utf8')
);

async function openReplay(page: Page, language: 'en' | 'ru' = 'en') {
  const url = new URL('/replay?url=/__replay-rounds__.json', process.env.SKADI_URL);
  await page.route(new URL('/__replay-rounds__.json', url).href, async (route) => {
    const fixture = await page.evaluate(
      async ({ path, file }) => {
        const { replayWithWall } = await import(path);
        file.log = file.log.slice(0, 8);
        const source = replayWithWall(file);
        const game: ReplayGame = source.pantheon;
        game.players.forEach(
          (player, index) => (player.name = ['Alice', 'Bob', 'Carol', 'David'][index])
        );
        game.rounds = game.rounds.slice(0, 8);
        const [alice, bob, carol, david] = game.players.map((player) => player.id);
        const base = { roundIndex: 0, honbaCount: 0, riichi: [] };
        const win = { winnerId: alice, yaku: { '36': 1, '53': 2 }, han: 3, fu: 30, points: [] };
        game.rounds[0].result.status = {
          ...base,
          type: 'ron',
          loserId: bob,
          wins: [win, { ...win, winnerId: carol, yaku: { '8': 26 }, han: 0 }],
        };
        game.rounds[1].index = 0;
        game.rounds[1].honba = 1;
        game.rounds[1].result.status = {
          ...base,
          ...win,
          type: 'tsumo',
          winnerId: david,
          han: 1,
          yaku: { '35': 1 },
        };
        game.rounds[2].result.status = { ...base, type: 'draw', tenpaiIds: [], points: [] };
        game.rounds[3].result.status = { ...base, type: 'abortiveDraw' };
        return source;
      },
      { path: '/app/testing/replayFixture.ts', file: replay }
    );
    await route.fulfill({ body: JSON.stringify(fixture), contentType: 'application/json' });
  });
  await page.goto(url.href);
  await expect(
    canvasUi(page).getByRole('button', {
      name: language === 'ru' ? 'Сыгранные раздачи' : 'Played rounds',
      exact: true,
    })
  ).toBeEnabled({ timeout: 30_000 });
}

const position = (page: Page) =>
  page.evaluate(() => {
    const bridge = (
      window as unknown as {
        __skadiReplay: {
          state(): {
            round: number;
            cursor: number;
            playing: boolean;
            roundsOpen: boolean;
            phase: string;
            seat: number;
            showAll: boolean;
            wallOpen: boolean;
          };
        };
      }
    ).__skadiReplay;
    const { round, cursor, playing, roundsOpen, phase, seat, showAll, wallOpen } = bridge.state();
    return { round, cursor, playing, roundsOpen, phase, seat, showAll, wallOpen };
  });

for (const zen of [false, true]) {
  test(`player portraits select any perspective directly${zen ? ' in Zen' : ''}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 640, height: 384 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.addInitScript(
      (enabled) => localStorage.setItem('skadi.zenMode', String(enabled)),
      zen
    );
    await openReplay(page);
    const ui = canvasUi(page);
    const initial = await position(page);
    for (const [seat, name] of [
      [3, 'David'],
      [1, 'Bob'],
      [2, 'Carol'],
      [0, 'Alice'],
    ] as const) {
      const target = ui.getByRole('button', { name: `View as ${name}`, exact: true });
      await expect(target).toHaveCount(1);
      const box = await target.boundingBox();
      expect(box.width).toBeGreaterThanOrEqual(54);
      expect(box.height).toBeGreaterThanOrEqual(44);
      await target.click();
      await expect
        .poll(() => position(page))
        .toMatchObject({ seat, round: initial.round, cursor: initial.cursor });
      await expect(target).toHaveAttribute('aria-pressed', 'true');
      await target.click();
      await expect
        .poll(() => position(page))
        .toMatchObject({ seat, round: initial.round, cursor: initial.cursor });
    }
    const target = ui.getByRole('button', { name: 'View as David', exact: true });
    const box = await target.boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await expect(ui.getByRole('tooltip', { name: 'View as David', exact: true })).toBeVisible();
    await ui.getByRole('button', { name: 'Show wall', exact: true }).click();
    await target.click();
    await expect
      .poll(() => position(page))
      .toMatchObject({ seat: 3, cursor: initial.cursor, wallOpen: true });
  });
}

test('player-action buttons, keyboard shortcuts and wheel stepping respect replay boundaries', async ({
  page,
}) => {
  test.setTimeout(90000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openReplay(page);
  const ui = canvasUi(page);
  const previous = ui.getByRole('button', {
    name: 'Previous action by viewed player',
    exact: true,
  });
  const next = ui.getByRole('button', { name: 'Next action by viewed player', exact: true });
  await expect(previous).toBeDisabled();
  const targets = await page.evaluate(() => {
    const bridge = (
      window as unknown as { __skadiReplay: { state(): { game: ReplayGame; seat: number } } }
    ).__skadiReplay;
    const { game, seat } = bridge.state();
    return game.rounds
      .flatMap((round, index) =>
        round.events.flatMap((event, at) => {
          const own =
            event.type === 'end'
              ? event.declaration !== 'draw' && event.seats.includes(seat)
              : event.type !== 'draw' && event.seat === seat;
          if (!own) return [];
          let cursor = at + 1;
          while (round.events[cursor]?.type === 'draw') cursor++;
          return [{ round: index, cursor }];
        })
      )
      .slice(0, 2);
  });
  expect(targets).toHaveLength(2);
  await next.click();
  await expect.poll(() => position(page)).toMatchObject({ ...targets[0], playing: false });
  await page.keyboard.press('Shift+ArrowRight');
  await expect.poll(() => position(page)).toMatchObject(targets[1]);
  await page.keyboard.press('Shift+ArrowLeft');
  await expect.poll(() => position(page)).toMatchObject(targets[0]);
  await page.keyboard.press('PageDown');
  await expect.poll(() => position(page)).toMatchObject({ round: 1, cursor: 1 });
  await page.keyboard.press('PageUp');
  await expect.poll(() => position(page)).toMatchObject({ round: 0, cursor: 1 });
  const canvas = (await page.locator('.applicationCanvas').boundingBox())!;
  await page.mouse.move(canvas.x + canvas.width / 2, canvas.y + canvas.height / 3);
  await page.mouse.wheel(0, 120);
  await expect.poll(() => position(page)).toMatchObject({ round: 0, cursor: 3, playing: false });
  await page.mouse.wheel(0, -120);
  await expect.poll(() => position(page)).toMatchObject({ round: 0, cursor: 1 });
  await ui.getByRole('button', { name: 'Played rounds', exact: true }).click();
  await page.mouse.move(canvas.x + canvas.width / 2, canvas.y + canvas.height / 2);
  await page.mouse.wheel(0, 120);
  await expect.poll(() => position(page)).toMatchObject({ round: 0, cursor: 1, roundsOpen: true });
  await ui.getByRole('button', { name: 'Close round list', exact: true }).click();
  await ui.getByRole('button', { name: 'Show wall', exact: true }).click();
  await page.mouse.move(canvas.x + canvas.width / 3, canvas.y + canvas.height * 0.05);
  await page.mouse.wheel(0, 120);
  await expect.poll(() => position(page)).toMatchObject({ round: 0, cursor: 1, wallOpen: true });
});

test('replay draws automatically and explicit steps restore silently using the same tiles', async ({
  page,
}) => {
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await openReplay(page);
  const ui = canvasUi(page);
  const next = ui.getByRole('button', { name: 'Next turn', exact: true });
  const previous = ui.getByRole('button', { name: 'Previous turn', exact: true });
  await expect.poll(async () => (await position(page)).cursor).toBe(1);
  await expect(previous).toBeDisabled();
  const snapshot = () =>
    page.evaluate(async (path) => {
      const { TileStore } = await import(path);
      const bridge = (
        window as unknown as {
          __skadiReplay: {
            whenIdle(): Promise<void>;
            state(): { frame: unknown; game: ReplayGame };
            scene(): {
              uid: string;
              transformNodes: Array<{
                uniqueId: number;
                metadata?: { skadiTileId?: number; skadiAnimations?: Record<string, number> };
              }>;
            };
          };
        }
      ).__skadiReplay;
      await bridge.whenIdle();
      const scene = bridge.scene();
      return {
        uid: scene.uid,
        tiles: TileStore.values(scene).map(
          (tile: { getId(): number; getRoot(): { uniqueId: number } }) => [
            tile.getId(),
            tile.getRoot().uniqueId,
          ]
        ),
        animations: scene.transformNodes.reduce(
          (sum, node) =>
            sum +
            Object.values(node.metadata?.skadiAnimations ?? {}).reduce(
              (count, value) => count + value,
              0
            ),
          0
        ),
        frame: bridge.state().frame,
      };
    }, '/app/gui/scene/objects/tileStore.ts');
  const initial = await snapshot();
  await next.click();
  await expect.poll(async () => (await position(page)).cursor).toBe(3);
  await expect(next).toBeEnabled();
  const first = await snapshot();
  expect(first.tiles).toEqual(initial.tiles);
  expect(first.uid).toBe(initial.uid);
  expect(first.animations).toBe(initial.animations);
  await next.click();
  await expect.poll(async () => (await position(page)).cursor).toBe(5);
  await previous.click();
  await expect.poll(async () => (await position(page)).cursor).toBe(3);
  await expect(next).toBeEnabled();
  expect(await snapshot()).toEqual(first);
  // Table clicks retain forward animations and automatically take the following tile.
  await page.mouse.click(850, 500);
  await expect.poll(async () => (await position(page)).cursor).toBe(5);
  await expect(next).toBeEnabled();
  expect((await snapshot()).animations).toBeGreaterThan(first.animations);
  expect((await snapshot()).tiles).toEqual(initial.tiles);
  expect(errors).toEqual([]);
});

test('SKADI-079: round list shows results, pauses playback and seeks to opening deals', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.clock.install();
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await openReplay(page);
  const ui = canvasUi(page);
  await ui.getByRole('button', { name: 'Show all hands', exact: true }).click();
  await ui.getByRole('button', { name: 'View as Bob', exact: true }).click();
  await ui.getByRole('button', { name: 'Show wall', exact: true }).click();
  await ui.getByRole('button', { name: 'Play', exact: true }).click();
  await ui.getByRole('button', { name: 'Played rounds', exact: true }).click();
  const dialog = ui.getByRole('dialog', { name: 'Played rounds', exact: true });
  await expect(dialog).toBeVisible();
  const paused = await position(page);
  expect(paused).toMatchObject({
    playing: false,
    roundsOpen: true,
    seat: 1,
    showAll: true,
    wallOpen: true,
  });
  await expect(ui.getByRole('button', { name: 'Next turn', exact: true })).toBeDisabled();
  const ron = dialog.getByRole('button', { name: '東1 · 0 honba · Ron', exact: true });
  await expect(ron.getByRole('group', { name: 'Alice (Bob) · 3 han', exact: true })).toBeVisible();
  await expect(
    ron.getByRole('group', { name: 'Carol (Bob) · 2 × yakuman', exact: true })
  ).toBeVisible();
  const tsumo = dialog.getByRole('button', { name: '東1 · 1 honba · Tsumo', exact: true });
  await expect(tsumo.getByRole('group', { name: 'David · 1 han', exact: true })).toBeVisible();
  await expect(
    ron.getByRole('group', { name: 'Riichi (1 han), Dora (2 han)', exact: true })
  ).toBeVisible();
  await expect(
    tsumo.getByRole('group', { name: 'Menzentsumo (1 han)', exact: true })
  ).toBeVisible();
  const rows = dialog.getByRole('button').filter({ hasText: /honba/ });
  expect(await rows.all()).toHaveLength(8);
  await pauseSkadiTime(page);
  const bounds = await page.locator('.applicationCanvas').boundingBox();
  await page.mouse.click(bounds!.x + 5, bounds!.y + 5);
  await advanceSkadiTime(page, 1000);
  expect(await position(page)).toEqual(paused);
  await page.screenshot({ path: test.info().outputPath('played-rounds.png') });
  await page.clock.resume();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await replayIdle(page);
  const resumed = await position(page);
  // Closing may finish an automatic draw that was suspended by the round list.
  expect(resumed.cursor - paused.cursor).toBeGreaterThanOrEqual(0);
  expect(resumed.cursor - paused.cursor).toBeLessThanOrEqual(1);
  expect(resumed).toEqual({ ...paused, cursor: resumed.cursor, roundsOpen: false });
  await ui.getByRole('button', { name: 'Played rounds', exact: true }).click();
  await tsumo.click();
  await expect
    .poll(() => position(page))
    .toMatchObject({
      round: 1,
      cursor: 1,
      phase: 'table',
      playing: false,
      roundsOpen: false,
      seat: 1,
      showAll: true,
      wallOpen: true,
    });
  await expect(dialog).toBeHidden();
  await expect(ui.getByRole('button', { name: 'Hide wall', exact: true })).toBeEnabled();
  await ui.getByRole('button', { name: 'Played rounds', exact: true }).click();
  const last = rows.nth(7);
  await last.focus();
  await expect(last).toBeInViewport();
  await last.press('Enter');
  await expect.poll(() => position(page)).toMatchObject({ round: 7, cursor: 1, roundsOpen: false });
  expect(errors).toEqual([]);
});

test('round list highlights only involved current-user nicknames independently of perspective', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openReplay(page);
  await page.locator('.applicationCanvas').evaluate((element) => {
    const game = (window as any).__skadiReplay.state().game as ReplayGame;
    game.rounds = game.rounds.slice(0, 4);
    const ids = game.players.map((player) => player.id);
    for (const [index, tenpaiIds] of [
      [2, [ids[0], ids[1]]],
      [3, []],
    ] as const) {
      game.rounds[index].result.status = {
        type: 'draw',
        roundIndex: 0,
        honbaCount: 0,
        riichi: [],
        tenpaiIds: [...tenpaiIds],
        points: [],
      };
    }
    (element as HTMLCanvasElement & { skadiApply(state: unknown): void }).skadiApply({
      playback: { ...game, viewer: ids[0], pantheonPlayers: true },
    });
  });
  const ui = canvasUi(page);
  await ui.getByRole('button', { name: 'View as Bob', exact: true }).click();
  await ui.getByRole('button', { name: 'Played rounds', exact: true }).click();
  const controls = await ui.all();
  expect(
    controls
      .filter((control) => (control as any).metadata?.currentUser)
      .map((control) => control.text)
  ).toEqual(['Alice', 'Alice']);
  expect(
    controls.some(
      (control) =>
        control.name === 'replay-rounds-tracked-player' ||
        /replay-round-\d+-change/.test(control.name)
    )
  ).toBe(false);
  const entries = controls
    .filter((control) => /^replay-round-\d+-entry-\d+$/.test(control.name))
    .map((control) => control.label);
  expect(entries).toEqual([
    'Alice (Bob) · 3 han',
    'Carol (Bob) · 2 × yakuman',
    'David · 1 han',
    'Tempai: Alice, Bob',
    'All noten',
  ]);
  await page.screenshot({ path: test.info().outputPath('round-list-current-user.png') });
});

for (const language of ['en', 'ru'] as const) {
  test(`compact replay selector lays out wins and draw summaries in ${language}`, async ({
    page,
    context,
  }, info) => {
    await context.addCookies([{ name: 'lng', value: language, url: process.env.SKADI_URL! }]);
    await page.setViewportSize(
      language === 'en' ? { width: 1280, height: 768 } : { width: 568, height: 320 }
    );
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openReplay(page, language);
    const names = [
      '碧海白雲東南西北碧海白雲'.repeat(2),
      'Bob',
      'Carol',
      '東西南北春夏秋冬東西南北',
    ];
    await page.locator('.applicationCanvas').evaluate((element, nicknames) => {
      const game = (window as any).__skadiReplay.state().game as ReplayGame;
      game.players.forEach((player, index) =>
        Object.assign(player, { name: nicknames[index], title: nicknames[index] })
      );
      const ids = game.players.map((player) => player.id);
      game.rounds[0].index = 0;
      game.rounds[1].index = 4;
      game.rounds[1].honba = 12;
      game.rounds[2].index = 8;
      for (const [index, tenpaiIds] of [
        [2, [ids[0], ids[1]]],
        [6, ids],
      ] as const) {
        game.rounds[index].result.status = {
          type: 'draw',
          roundIndex: index,
          honbaCount: 0,
          riichi: [],
          tenpaiIds: [...tenpaiIds],
          points: [],
        };
      }
      for (const [index, han] of [
        [4, 4],
        [5, 5],
      ] as const) {
        game.rounds[index].result.status = {
          type: 'tsumo',
          roundIndex: index,
          honbaCount: 0,
          riichi: [],
          winnerId: ids[1],
          han,
          fu: 40,
          yaku: { '36': 1, '53': han - 1 },
          points: [],
        };
      }
      game.rounds[7].index = 9;
      game.rounds[7].result.status = {
        type: 'ron',
        roundIndex: 7,
        honbaCount: 0,
        riichi: [],
        loserId: ids[3],
        wins: ids.slice(0, 3).map((winnerId, index) => ({
          winnerId,
          han: index + 4,
          fu: 30 + index * 10,
          yaku: { '36': 1, '53': index + 3 },
          points: [],
        })),
      };
      (element as HTMLCanvasElement & { skadiApply(state: unknown): void }).skadiApply({
        playback: { ...game, viewer: ids[0], pantheonPlayers: true },
      });
    }, names);
    const ui = canvasUi(page);
    await ui
      .getByRole('button', {
        name: language === 'ru' ? 'Сыгранные раздачи' : 'Played rounds',
        exact: true,
      })
      .click();
    const controls = await ui.all();
    const get = (name: string) => controls.find((control) => control.name === name)!;
    for (const [index, title] of [
      [0, '東1'],
      [1, '南1'],
      [2, '西1'],
    ] as const) {
      const round = get(`replay-round-${index}-title`);
      const honba = get(`replay-round-${index}-honba`);
      const icon = get(`replay-round-${index}-honba-icon`);
      const outcome = get(`replay-round-${index}-outcome`);
      expect(round.text).toBe(title);
      expect(honba.bounds.y).toBe(round.bounds.y);
      expect(icon.bounds.x).toBeGreaterThan(round.bounds.x + round.bounds.width);
      expect(honba.bounds.x).toBeGreaterThan(icon.bounds.x + icon.bounds.width);
      expect(outcome.bounds.y).toBeGreaterThanOrEqual(round.bounds.y + round.bounds.height);
    }
    expect(get('replay-round-1-honba').text).toBe('12');
    const han = language === 'ru' ? 'хан' : 'han';
    const fu = language === 'ru' ? 'фу' : 'fu';
    expect(get('replay-round-4-entry-0').label).toBe(`Bob · 4 ${han}`);
    expect(get('replay-round-5-entry-0').label).toBe(`Bob · 5 ${han} · 40 ${fu}`);
    const triple = [0, 1, 2].map((index) => get(`replay-round-7-entry-${index}`));
    expect(triple.map((line) => line.label)).toEqual([
      `${names[0]} (${names[3]}) · 4 ${han}`,
      `Bob (${names[3]}) · 5 ${han} · 40 ${fu}`,
      `Carol (${names[3]}) · 6 ${han} · 50 ${fu}`,
    ]);
    for (let index = 1; index < triple.length; index++)
      expect(triple[index].bounds.y).toBeGreaterThanOrEqual(
        triple[index - 1].bounds.y + triple[index - 1].bounds.height
      );
    expect(triple[0].bounds.height).toBeGreaterThan(triple[1].bounds.height);
    expect(get('replay-round-2-entry-0').label).toBe(
      `${language === 'ru' ? 'Темпай' : 'Tempai'}: ${names[0]}, Bob`
    );
    expect(get('replay-round-3-entry-0').label).toBe(
      language === 'ru' ? 'Абортивная ничья' : 'Abortive draw'
    );
    expect(get('replay-round-6-entry-0').label).toBe(
      language === 'ru' ? 'Все в темпае' : 'All tempai'
    );
    expect(get('replay-round-2-entry-0').bounds.x).toBe(triple[0].bounds.x);
    const yaku = get('replay-round-7-entry-0-yaku');
    expect(yaku.bounds.x).toBe(triple[0].bounds.x);
    expect(
      Math.abs(yaku.bounds.y - triple[0].bounds.y - triple[0].bounds.height)
    ).toBeLessThanOrEqual(2);
    expect(yaku.label).toContain(language === 'ru' ? 'Риичи' : 'Riichi');
    expect(
      controls.some(
        (control) =>
          /replay-round-\d+-(change|yaku)$/.test(control.name) ||
          control.name === 'replay-rounds-tracked-player'
      )
    ).toBe(false);
    expect(
      controls.filter((control) => ['Round', 'Outcome / players', 'Yaku'].includes(control.text))
    ).toEqual([]);
    await page.screenshot({ path: info.outputPath(`round-list-${language}-top.png`) });
    const last = ui.getByRole('button', { name: get('replay-round-7').label, exact: true });
    await last.focus();
    await expect(last).toBeInViewport();
    await page.screenshot({ path: info.outputPath(`round-list-${language}-triple-ron.png`) });
  });
}

test('SKADI-079: round list remains available over round and session results', async ({ page }) => {
  test.setTimeout(120_000);
  await openReplay(page);
  const ui = canvasUi(page);
  const dialog = ui.getByRole('dialog', { name: 'Played rounds', exact: true });
  await page.evaluate(() => {
    const bridge = (
      window as unknown as {
        __skadiReplay: { state(): { game: ReplayGame }; seek(round: number, cursor: number): void };
      }
    ).__skadiReplay;
    bridge.seek(2, bridge.state().game.rounds[2].events.length);
  });
  await ui.getByRole('button', { name: 'Next turn', exact: true }).click();
  await expect.poll(() => position(page)).toMatchObject({ phase: 'roundResults' });
  await ui.getByRole('button', { name: 'Played rounds', exact: true }).click();
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('button', { name: /Exhaustive draw/ })).toContainText('All noten');
  const abort = dialog.getByRole('button', { name: /Abortive draw/ });
  await abort.focus();
  await expect(abort).toContainText('Abortive draw');
  await ui.getByRole('button', { name: 'Close round list', exact: true }).click();
  await expect
    .poll(() => position(page))
    .toMatchObject({ phase: 'roundResults', roundsOpen: false });
  await ui.getByRole('button', { name: 'Played rounds', exact: true }).click();
  await abort.click();
  await expect
    .poll(() => position(page))
    .toMatchObject({ round: 3, cursor: 1, phase: 'table', roundsOpen: false });
  for (let round = 3; round < 8; round++)
    await ui.getByRole('button', { name: 'Next round', exact: true }).click();
  await expect.poll(() => position(page)).toMatchObject({ phase: 'sessionResults' });
  const returnButton = await ui
    .getByRole('button', { name: 'Return to lobby', exact: true })
    .boundingBox();
  for (const name of [
    'Previous round',
    'Previous action by viewed player',
    'Previous turn',
    'Play',
    'Next turn',
    'Next action by viewed player',
    'Next round',
  ]) {
    const transport = await ui.getByRole('button', { name, exact: true }).boundingBox();
    expect(transport.y).toBeGreaterThanOrEqual(returnButton.y + returnButton.height);
    expect(transport.y + transport.height).toBeLessThanOrEqual(page.viewportSize()!.height);
  }
  await ui.getByRole('button', { name: 'Played rounds', exact: true }).click();
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: '東1 · 0 honba · Ron', exact: true }).click();
  await expect
    .poll(() => position(page))
    .toMatchObject({ round: 0, cursor: 1, phase: 'table', roundsOpen: false });
});

test('SKADI-086: autoplay closes results and restores the next round in the same scene', async ({
  page,
}) => {
  test.setTimeout(90_000);
  await openReplay(page);
  const ui = canvasUi(page);
  await ui.getByRole('button', { name: 'Show wall', exact: true }).click();
  const sceneId = () =>
    page.evaluate(
      () =>
        (window as unknown as { __skadiReplay: { scene(): { uid: string } } }).__skadiReplay.scene()
          .uid
    );
  const original = await sceneId();
  await page.evaluate(() => {
    const bridge = (
      window as unknown as {
        __skadiReplay: { state(): { game: ReplayGame }; seek(round: number, cursor: number): void };
      }
    ).__skadiReplay;
    bridge.seek(2, bridge.state().game.rounds[2].events.length);
  });
  await replayIdle(page);
  expect(await sceneId()).toBe(original);
  const next = ui.getByRole('button', { name: 'Next turn', exact: true });
  await next.click();
  const results = ui.getByRole('dialog', { name: 'Round results', exact: true });
  await expect(results).toBeVisible();
  await expect(ui.getByRole('button', { name: 'Show all hands', exact: true })).toBeHidden();
  const resultsPosition = await next.boundingBox();
  await ui.getByRole('button', { name: 'Play', exact: true }).click();
  await expect
    // Double ron presents two winners and payments at 2.2 seconds per page.
    .poll(() => position(page), { timeout: 15_000 })
    .toMatchObject({ round: 3, phase: 'table', playing: true });
  await replayIdle(page);
  await ui.getByRole('button', { name: 'Pause', exact: true }).click();
  await replayIdle(page);
  expect(await sceneId()).toBe(original);
  await expect(results).toBeHidden();
  await expect(ui.getByRole('button', { name: 'Show all hands', exact: true })).toBeVisible();
  await expect(ui.getByRole('button', { name: 'Hide wall', exact: true })).toBeVisible();
  expect((await next.boundingBox()).y).toBeLessThan(resultsPosition.y);
  expect(await position(page)).toMatchObject({ round: 3, phase: 'table', playing: false });
});

test('SKADI-080: window shades block settings and replay controls behind them', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await openReplay(page);
  const ui = canvasUi(page);
  const settings = ui.getByRole('button', { name: 'Settings', exact: true });
  const rounds = ui.getByRole('button', { name: 'Played rounds', exact: true });
  const settingsPosition = await settings.boundingBox();
  const roundsPosition = await rounds.boundingBox();
  const nextPosition = await ui
    .getByRole('button', { name: 'Next turn', exact: true })
    .boundingBox();
  const clickPosition = (bounds: { x: number; y: number; width: number; height: number }) =>
    page.mouse.click(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
  await rounds.click();
  const before = await position(page);
  let controls = await ui.all();
  expect(
    controls.some((control) => control.name === 'replay-rounds-close-icon' && control.visible)
  ).toBe(true);
  expect(controls.some((control) => control.name === 'replay-rounds-close-label')).toBe(false);
  await page.screenshot({ path: test.info().outputPath('round-list-close-icon.png') });
  await clickPosition(settingsPosition);
  await ui.getByRole('button', { name: 'Close round list', exact: true }).click();
  await expect(ui.getByText('Game settings', { exact: true })).toBeHidden();
  expect(await position(page)).toEqual({ ...before, roundsOpen: false });
  await settings.click();
  await expect(ui.getByText('Game settings', { exact: true })).toBeVisible();
  controls = await ui.all();
  expect(
    controls.some((control) => control.name === 'game-settings-close-icon' && control.visible)
  ).toBe(true);
  await page.screenshot({ path: test.info().outputPath('settings-close-icon.png') });
  // The round-list button overlaps the settings close button at its center.
  // Use its exposed bottom edge to exercise the shade without closing settings.
  const closeBounds = await ui
    .getByRole('button', { name: 'Close settings', exact: true })
    .boundingBox();
  const roundsPoint = {
    x: roundsPosition.x + roundsPosition.width / 2,
    y: roundsPosition.y + roundsPosition.height - 1,
  };
  expect(roundsPoint.y).toBeGreaterThan(closeBounds.y + closeBounds.height);
  await page.mouse.click(roundsPoint.x, roundsPoint.y);
  await expect(ui.getByText('Game settings', { exact: true })).toBeVisible();
  await clickPosition(nextPosition);
  expect(await position(page)).toEqual({ ...before, roundsOpen: false });
  await ui.getByRole('button', { name: 'Close settings', exact: true }).click();
  await expect(ui.getByText('Game settings', { exact: true })).toBeHidden();
  await expect(ui.getByRole('dialog', { name: 'Played rounds', exact: true })).toBeHidden();
});

test('SKADI-081: scrolled round rows stay painted while the pointer moves between them', async ({
  page,
}) => {
  test.setTimeout(90_000);
  await openReplay(page);
  const ui = canvasUi(page);
  await ui.getByRole('button', { name: 'Played rounds', exact: true }).click();
  const viewer = (await ui.all()).find((control) => control.name === 'replay-rounds-scroll')!;
  await ui
    .getByRole('dialog', { name: 'Played rounds', exact: true })
    .getByRole('button')
    .filter({ hasText: /honba/ })
    .nth(7)
    .focus();
  await page.mouse.move(viewer.bounds.x + 20, viewer.bounds.y - 30);
  const paintedRows = () =>
    page.evaluate(() => {
      type Measure = { left: number; top: number; width: number; height: number };
      type GuiControl = { name: string; transformedMeasure: Measure; alpha: number };
      const scene = (
        window as unknown as {
          __skadiReplay: {
            scene(): {
              textures: {
                name: string;
                getDescendants(): GuiControl[];
                getContext(): CanvasRenderingContext2D;
                getControlByName(name: string): GuiControl & { verticalBar: { value: number } };
              }[];
            };
          };
        }
      ).__skadiReplay.scene();
      const texture = scene.textures.find((entry) => entry.name === 'skadi_replay_rounds')!;
      const scroll = texture.getControlByName('replay-rounds-scroll');
      const viewport = scroll.transformedMeasure;
      return {
        scroll: scroll.verticalBar.value,
        rows: texture
          .getDescendants()
          .filter((control) => /^replay-round-\d+$/.test(control.name))
          .filter(
            ({ transformedMeasure: bounds }) =>
              bounds.top >= viewport.top + 4 &&
              bounds.top + bounds.height <= viewport.top + viewport.height - 4
          )
          .map((control) => {
            const bounds = control.transformedMeasure;
            const pixel = texture
              .getContext()
              .getImageData(
                Math.floor(bounds.left + bounds.width * 0.97),
                Math.floor(bounds.top + bounds.height / 2),
                1,
                1
              ).data;
            return { name: control.name, alpha: control.alpha, pixel: Array.from(pixel) };
          }),
      };
    });
  await expect.poll(async () => (await paintedRows()).scroll).toBeGreaterThan(0.3);
  const rows = (await ui.all()).filter(
    (control) => /^replay-round-\d+$/.test(control.name) && control.inViewport
  );
  expect(rows.length).toBeGreaterThan(1);
  await page.screenshot({ path: test.info().outputPath('scrolled-before-hover.png') });
  for (const row of rows) {
    await page.mouse.move(
      row.bounds.x + row.bounds.width / 2,
      row.bounds.y + row.bounds.height / 2
    );
    await page.evaluate(
      () =>
        new Promise<void>((resolve) => {
          requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
        })
    );
    const painted = await paintedRows();
    expect(painted.rows.length).toBeGreaterThan(1);
    for (const entry of painted.rows)
      expect(
        entry.pixel[2],
        `${entry.name} after hovering ${row.name}: ${entry.pixel}`
      ).toBeGreaterThan(70);
  }
  await page.screenshot({ path: test.info().outputPath('scrolled-after-hover.png') });
});

test('SKADI-083: character portraits render between the table and every interface layer', async ({
  page,
}) => {
  test.setTimeout(90_000);
  await openReplay(page);
  const layerStack = () =>
    page.evaluate(() => {
      const scene = (
        window as unknown as {
          __skadiReplay: {
            scene(): {
              uid: string;
              layers: {
                isBackground: boolean;
                texture?: {
                  name: string;
                  getClassName(): string;
                  metadata?: { skadiCutInActor?: string };
                };
              }[];
            };
          };
        }
      ).__skadiReplay.scene();
      return {
        scene: scene.uid,
        layers: scene.layers.map((layer, index) => ({
          index,
          background: layer.isBackground,
          texture: layer.texture?.name,
          gui: layer.texture?.getClassName() === 'AdvancedDynamicTexture',
          actor: layer.texture?.metadata?.skadiCutInActor,
        })),
      };
    });
  const checkStack = async () => {
    await expect
      .poll(async () => (await layerStack()).layers.filter((layer) => layer.actor).length)
      .toBe(4);
    const stack = await layerStack();
    const portraits = stack.layers.filter((layer) => layer.actor);
    const ui = stack.layers.filter((layer) => layer.gui && !layer.background && !layer.actor);
    expect(ui.map((layer) => layer.texture)).toEqual(
      expect.arrayContaining([
        'skadi_hud_backdrop',
        'skadi_hud',
        'skadi_replay_controls',
        'skadi_replay_rounds',
      ])
    );
    for (const portrait of portraits) {
      expect(portrait.background, `${portrait.actor} must render above the 3D table`).toBe(false);
      for (const control of ui)
        expect(
          portrait.index,
          `${portrait.actor} must render below ${control.texture}`
        ).toBeLessThan(control.index);
    }
    return stack.scene;
  };
  const original = await checkStack();
  await canvasUi(page).getByRole('button', { name: 'View as Bob', exact: true }).click();
  await expect.poll(async () => (await layerStack()).scene).not.toBe(original);
  await checkStack();
});

for (const deviceScaleFactor of [1, 2]) {
  test.describe(`touch scrolling at scale ${deviceScaleFactor}`, () => {
    test.use({
      viewport: { width: 844, height: 390 },
      deviceScaleFactor,
      hasTouch: true,
    });

    test('SKADI-082: swipe round lists without selecting rows, then tap to seek', async ({
      page,
      context,
    }) => {
      test.setTimeout(90_000);
      await openReplay(page);
      const ui = canvasUi(page);
      const rounds = await ui
        .getByRole('button', { name: 'Played rounds', exact: true })
        .boundingBox();
      await page.touchscreen.tap(rounds.x + rounds.width / 2, rounds.y + rounds.height / 2);
      const dialog = ui.getByRole('dialog', { name: 'Played rounds', exact: true });
      await expect(dialog).toBeVisible();
      const paused = await position(page);
      const viewer = (await ui.all()).find((control) => control.name === 'replay-rounds-scroll')!;
      const scrollValue = () =>
        page.evaluate(() => {
          const bridge = (
            window as unknown as {
              __skadiReplay: {
                scene(): {
                  textures: {
                    name: string;
                    getControlByName(name: string): { verticalBar: { value: number } };
                  }[];
                };
              };
            }
          ).__skadiReplay;
          return bridge
            .scene()
            .textures.find((texture) => texture.name === 'skadi_replay_rounds')!
            .getControlByName('replay-rounds-scroll').verticalBar.value;
        });
      const touch = await context.newCDPSession(page);
      const x = viewer.bounds.x + viewer.bounds.width / 2;
      const top = viewer.bounds.y + viewer.bounds.height * 0.15;
      const bottom = viewer.bounds.y + viewer.bounds.height * 0.85;
      const swipe = async (from: number, to: number) => {
        await touch.send('Input.dispatchTouchEvent', {
          type: 'touchStart',
          touchPoints: [{ x, y: from }],
        });
        for (let step = 1; step <= 6; step++)
          await touch.send('Input.dispatchTouchEvent', {
            type: 'touchMove',
            touchPoints: [{ x, y: from + ((to - from) * step) / 6 }],
          });
        await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        expect(await position(page)).toEqual(paused);
      };
      expect(await scrollValue()).toBe(0);
      await swipe(bottom, top);
      await expect.poll(scrollValue).toBeGreaterThan(0.2);
      await swipe(bottom, top);
      await swipe(bottom, top);
      await expect.poll(scrollValue).toBe(1);
      await page.screenshot({ path: test.info().outputPath('touch-scrolled-rounds.png') });
      await swipe(top, bottom);
      await expect.poll(scrollValue).toBeLessThan(0.8);
      await swipe(top, bottom);
      await swipe(top, bottom);
      await expect.poll(scrollValue).toBe(0);
      await touch.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: [{ x, y: top }],
      });
      await touch.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
      expect(await position(page)).toEqual(paused);
      const row = await dialog
        .getByRole('button', { name: '東1 · 1 honba · Tsumo', exact: true })
        .boundingBox();
      await page.touchscreen.tap(row.x + row.width / 2, row.y + row.height / 2);
      await expect
        .poll(() => position(page))
        .toMatchObject({
          round: 1,
          cursor: 1,
          phase: 'table',
          roundsOpen: false,
        });
      await expect(dialog).toBeHidden();
    });
  });
}

test('disabled replay back buttons do not advance the table, and back crosses round boundaries', async ({
  page,
}) => {
  await openReplay(page);
  await replayIdle(page);
  const ui = canvasUi(page);
  const initial = await position(page);
  for (const name of ['Previous turn', 'Previous round']) {
    const button = ui.getByRole('button', { name, exact: true });
    await expect(button).toBeDisabled();
    const bounds = await button.boundingBox();
    await page.mouse.click(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
    await replayIdle(page);
    expect(await position(page)).toEqual(initial);
  }
  const last = await page.evaluate(() => {
    const bridge = (window as any).__skadiReplay;
    bridge.seek(1, 1);
    return bridge.state().game.rounds[0].events.length;
  });
  await replayIdle(page);
  const back = ui.getByRole('button', { name: 'Previous turn', exact: true });
  await expect(back).toBeEnabled();
  await back.click();
  await expect
    .poll(() => position(page))
    .toMatchObject({ round: 0, cursor: last, phase: 'table', playing: false });
});
