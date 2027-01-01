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
import { createPantheonEvent } from './utils/pantheon-event';
import { skadiSceneModules, skadiStoreModule } from './utils/skadi-hud';

test('SKADI-011: normal multiplayer page renders the local hand and starting scores', async ({
  browser,
  request,
}) => {
  test.setTimeout(180_000);
  const response = await request.get(process.env.SKADI_URL!);
  await expect(response).toBeOK();
  test.skip(
    !(await response.text()).includes('/@vite/client'),
    'Scene inspection requires the development server'
  );
  const people = await createTestAccounts(request, 4);
  const contexts = await Promise.all(
    people.map(() => addonContext(browser, { viewport: { width: 960, height: 720 } }))
  );
  try {
    const setupContext = await addonContext(browser);
    const setup = await setupContext.newPage();
    const { id: testLobby, title } = await createPantheonEvent(setup, people, {
      startPoints: 35000,
      withAkadora: false,
      turnDuration: '60+20',
      doraHighlights: false,
      waitPopups: false,
    });
    await setupContext.close();
    const pages = await Promise.all(contexts.map((context) => context.newPage()));
    for (const [index, page] of pages.entries()) {
      await page.goto(process.env.SKADI_URL!);
      await chooseLogin(page);
      await authUi(page).getByLabel('Email', { exact: true }).fill(people[index].email);
      await authUi(page).getByLabel('Password', { exact: true }).fill(people[index].password);
      await authUi(page).getByRole('button', { name: 'Log in', exact: true }).click();
      await expect(
        canvasUi(page).getByRole('button', { name: 'Common lobby', exact: true })
      ).toBeVisible();
      const storeModule = await skadiStoreModule(page);
      await canvasUi(page).getByRole('button', { name: 'Event lobbies', exact: true }).click();
      await canvasUi(page).getByRole('button', { name: title, exact: true }).click();
      await expect
        .poll(() =>
          page.evaluate(async (modulePath) => {
            const { store } = await import(modulePath);
            return store.redux.getState().lobby?.current;
          }, storeModule)
        )
        .toBe(testLobby);
      await page.evaluate(
        async ({ modulePath, lobby }) => {
          const { store } = await import(modulePath);
          store.dispatch({ type: 'EGRESS_REQUEST_MATCHMAKING', payload: { lobby } });
        },
        { modulePath: storeModule, lobby: testLobby }
      );
    }
    for (const page of pages) {
      let startup: unknown;
      await expect(
        canvasUi(page).getByRole('status', { name: 'Loading…', exact: true })
      ).toBeHidden({ timeout: 30_000 });
      await expect
        .poll(
          async () => {
            const status = await page.evaluate(
              async (paths) => {
                const { store } = await import(paths.store);
                const { res } = await import(paths.resources);
                const { inspectTiles } = await import(paths.inspection);
                const { AnimationQueue } = await import(paths.queue);
                const round = store.redux.getState().currentRound;
                if (round.hand.length < 13 || !res.mat.table)
                  return { ready: false, hand: round.hand.length, table: !!res.mat.table };
                const scene = res.mat.table.getScene();
                const tiles = inspectTiles(scene);
                const visible = tiles.filter(
                  (tile: { visible: boolean; zone: string; seat: number }) =>
                    tile.visible && tile.zone === 'hand' && tile.seat === round.playerIndex
                ).length;
                const idle = AnimationQueue.get(scene).isIdle;
                return {
                  ready: idle && visible === round.hand.length,
                  idle,
                  visible,
                  hand: round.hand.length,
                  playerIndex: round.playerIndex,
                  tiles: tiles.filter((tile: { zone: string }) => tile.zone === 'hand'),
                };
              },
              {
                store: await skadiStoreModule(page),
                ...(await skadiSceneModules(page)),
                inspection: '/app/testing/sceneInspection.ts',
              }
            );
            startup = status;
            return status.ready;
          },
          { timeout: 30_000 }
        )
        .toBe(true)
        .catch(async (error) => {
          const info = test.info();
          await info.attach('table-startup', {
            body: JSON.stringify(startup),
            contentType: 'application/json',
          });
          throw error;
        });
    }
    for (const [index, page] of pages.entries()) {
      await expect(page.locator('.gameTable canvas')).toBeVisible();
      expect(
        await page.evaluate(
          async (path) => (await import(path)).store.redux.getState().currentRound,
          await skadiStoreModule(page)
        )
      ).toMatchObject({ doraHighlights: false, waitPopups: false, discardWaits: undefined });
      await expect(
        canvasUi(page).getByRole('status', { name: 'Loading…', exact: true })
      ).toBeHidden({ timeout: 30_000 });
      const rendered = await page.evaluate(
        async (paths) => {
          const { store } = await import(paths.store);
          const { res } = await import(paths.resources);
          const { inspectTiles, pointForTile } = await import(paths.inspection);
          const scene = res.mat.table.getScene();
          const state = store.redux.getState();
          return {
            playerIndex: state.currentRound.playerIndex,
            hand: state.currentRound.hand,
            stateScores: state.currentGame.scores,
            redDora: state.currentRound.redDora,
            timing: state.timing,
            tiles: inspectTiles(scene),
            // Rust submits scores on its console surface; legacy transform handles are tiles.
            scores: scene.inspect().scores,
            point: state.currentRound.hand.length
              ? pointForTile(scene, {
                  tileId: state.currentRound.hand[0],
                  seat: state.currentRound.playerIndex,
                  zone: 'hand',
                })
              : undefined,
          };
        },
        {
          store: await skadiStoreModule(page),
          ...(await skadiSceneModules(page)),
          inspection: '/app/testing/sceneInspection.ts',
        }
      );
      await test.info().attach(`player-${index}`, {
        body: JSON.stringify(rendered),
        contentType: 'application/json',
      });
      await page.screenshot({ path: `test-results/live-multiplayer-${index}.png` });
      expect(rendered.hand.length).toBeGreaterThanOrEqual(13);
      expect(rendered.redDora).toBe(false);
      expect(rendered.timing?.turnMs).toBe(20_000);
      expect(Object.values(rendered.timing?.reserveMs ?? {})).toEqual([
        60_000, 60_000, 60_000, 60_000,
      ]);
      expect(Object.values(rendered.stateScores)).toEqual([35000, 35000, 35000, 35000]);
      expect(
        rendered.tiles.filter(
          (tile: { visible: boolean; zone: string; seat: number }) =>
            tile.visible && tile.zone === 'hand' && tile.seat === rendered.playerIndex
        )
      ).toHaveLength(rendered.hand.length);
      expect(rendered.scores).toEqual([35000, 35000, 35000, 35000]);
      expect(rendered.tiles.some((tile: { dora: boolean }) => tile.dora)).toBe(false);
      expect(rendered.point?.x).toBeGreaterThan(0);
      expect(rendered.point?.x).toBeLessThan(960);
      expect(rendered.point?.y).toBeGreaterThan(0);
      expect(rendered.point?.y).toBeLessThan(720);
    }
  } finally {
    await Promise.all(contexts.map((context) => context.close()));
  }
});
