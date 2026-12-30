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

type WaitingCanvas = HTMLCanvasElement & {
  skadiState(): {
    playerId: number;
    currentRound: { tableState: { players: number[] }; hand: number[] };
    currentGame: { greeting?: { readyPlayers: number[] } };
  };
  skadiApply(state: object): void;
};

test('a ready player sees the remaining startup readiness on the table', async ({ page }) => {
  await page.goto(new URL('/__scene-tests__', process.env.SKADI_URL).href);
  await page.waitForFunction(() => !!(window as any).__skadiSceneTest);
  await page.evaluate(() => (window as any).__skadiSceneTest.whenIdle());
  await page.evaluate(() => {
    const canvas = document.querySelector<WaitingCanvas>('.applicationCanvas');
    if (!canvas) throw new Error('The game canvas is unavailable');
    const original = canvas.skadiState();
    (window as any).__waitingOriginal = original;
    const state = structuredClone(original);
    const ids = state.currentRound.tableState.players;
    state.playerId = ids[0];
    state.currentGame.greeting = { readyPlayers: ids.slice(0, 2) };
    state.currentRound.hand = [];
    canvas.skadiApply(state);
  });
  const message = canvasUi(page).getByRole('status', {
    name: 'Waiting for players… (2/4 ready)',
    exact: true,
  });
  await expect(message).toBeVisible();
  await page.evaluate(() => {
    const canvas = document.querySelector<WaitingCanvas>('.applicationCanvas');
    if (!canvas) throw new Error('The game canvas is unavailable');
    canvas.skadiApply((window as any).__waitingOriginal);
  });
  await expect(message).toBeHidden();
});

test('early spectator confirmation explains the wait until the next round is released', async ({
  page,
}) => {
  await page.goto(
    new URL('/screen-preview?embedded=1&screen=watch-table', process.env.SKADI_URL).href
  );
  await page.waitForFunction(
    () => document.getElementById('skadi-root')?.dataset.previewReady === 'true'
  );
  const bridge = await page.request.get(new URL('/web/bridge.ts', process.env.SKADI_URL).href);
  const modelPath = (await bridge.text()).match(
    /from ["']([^"']+\/Common\/replay\/model\.ts[^"']*)["']/
  )?.[1];
  expect(modelPath).toBeTruthy();
  await page.evaluate(async (replayPath) => {
    const queuePath = '/app/watch/WatchQueue.ts';
    const fixturePath = '/app/testing/replayPreview.ts';
    const { WatchQueue } = await import(queuePath);
    const { previewReplay } = await import(fixturePath);
    const { replayFrame } = await import(replayPath);
    const game = previewReplay('female7');
    const round = game.rounds[0];
    const queue = new WatchQueue((table: Record<string, unknown>, restored: boolean) => {
      const canvas = document.querySelector<WaitingCanvas>('.applicationCanvas');
      if (!canvas) throw new Error('The game canvas is unavailable');
      canvas.skadiApply({ watchTable: { ...table, restored } });
    });
    queue.restore({
      sequence: 1,
      at: 0,
      state: {
        frame: replayFrame(game, round, round.events.length),
        round: round.index,
        honba: round.honba,
        redDora: true,
        tonpuusen: false,
        roundResult: round.result,
      },
    });
    queue.closeResults();
    (window as any).__waitingQueue = queue;
    (window as any).__waitingNext = {
      sequence: 2,
      at: 1,
      state: {
        frame: replayFrame(game, game.rounds[1], 0),
        round: game.rounds[1].index,
        honba: game.rounds[1].honba,
        redDora: true,
        tonpuusen: false,
      },
    };
  }, modelPath!);
  const message = canvasUi(page).getByRole('status', {
    name: 'Waiting for next round…',
    exact: true,
  });
  await expect(message).toBeVisible();
  await page.evaluate(() =>
    (window as any).__waitingQueue.receive([(window as any).__waitingNext])
  );
  await expect(message).toBeHidden();
});
