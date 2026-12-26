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

import { authUi, createReturningSkadiAccounts as createTestAccounts } from './utils/skadi-auth';
import { canvasUi, expect } from './utils/skadi-canvas';
import { test } from './utils/addon-test';
import { writeFile } from 'node:fs/promises';
import { withScreenshotsOnTestFail } from './utils/screenshots';
import { clickHud, skadiSceneModules, skadiStoreModule } from './utils/skadi-hud';
import { observeSkadiSocket } from './utils/skadi-socket';

withScreenshotsOnTestFail();
test.use({ addonEnabled: false });

test('AI exit stops greeting and queued presentation immediately and releases the match', async ({
  page,
  request,
}) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 960, height: 720 });
  const [person] = await createTestAccounts(request, 1);
  await page.goto(process.env.SKADI_URL!);
  await authUi(page).getByLabel('Email', { exact: true }).fill(person.email);
  await authUi(page).getByLabel('Password', { exact: true }).fill(person.password);
  await authUi(page).getByRole('button', { name: 'Log in', exact: true }).click();
  const ui = canvasUi(page);
  const exit = ui.getByRole('button', { name: 'Exit game', exact: true });
  const matches: string[] = [];
  for (const phase of ['greeting', 'pending']) {
    const module = await skadiStoreModule(page);
    const state = () =>
      page.evaluate(async (path) => {
        const { store } = await import(path);
        const current = store.redux.getState();
        return { matchId: current.currentMatchId, lobby: current.lobby?.current };
      }, module);
    await ui.getByRole('button', { name: 'Common lobby', exact: true }).click();
    await expect.poll(async () => (await state()).lobby).toBe(0);
    await ui.getByRole('button', { name: 'Play with AI', exact: true }).click();
    const ready = ui.getByRole('button', { name: 'Ready to play', exact: true });
    await expect(ready).toBeVisible({ timeout: 30_000 });
    await expect(exit).toBeVisible();
    await expect(exit).toBeEnabled();
    const matchId = (await state()).matchId;
    expect(matchId).toBeTruthy();
    expect(matches).not.toContain(matchId);
    matches.push(matchId);
    const bounds = await exit.boundingBox();
    const settings = await ui.getByRole('button', { name: 'Settings', exact: true }).boundingBox();
    const scale = (await page.locator('.applicationCanvas').boundingBox())!.width / 1280;
    expect(bounds.width).toBeCloseTo(72 * scale, 0);
    expect(bounds.y).toBe(settings.y);
    expect(settings.x - bounds.x - bounds.width).toBeCloseTo(8 * scale, 0);
    if (phase === 'pending') {
      // Hold presentation indefinitely: exiting must bypass its queued table updates.
      await page.evaluate(async () => {
        const path = '/app/testing/sceneInspection.ts';
        const { currentScene } = await import(path);
        currentScene().client.pause_presentation(true);
      });
      await ready.click();
      await expect
        .poll(() =>
          page.evaluate(async () => {
            const path = '/app/testing/sceneInspection.ts';
            const { currentScene } = await import(path);
            return currentScene().status().pending;
          })
        )
        .toBeGreaterThan(0);
    }
    await exit.click();
    await expect.poll(async () => (await state()).matchId).toBeUndefined();
    await expect(ui.getByRole('button', { name: 'Common lobby', exact: true })).toBeVisible();
    await expect(exit).toBeHidden();
    await page.reload();
    await expect(ui.getByRole('button', { name: 'Common lobby', exact: true })).toBeVisible();
    await expect(exit).toBeHidden();
    expect((await state()).matchId).toBeUndefined();
  }
});

test('SKADI-061: an abandoned AI session expires after 30 seconds and allows a fresh match', async ({
  page,
  request,
}) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 960, height: 720 });
  const practice = await page.context().newPage();
  await practice.setViewportSize({ width: 960, height: 720 });
  const [person] = await createTestAccounts(request, 1);
  const events: Array<[string, unknown]> = [];
  for (const tab of [page, practice])
    observeSkadiSocket(tab, { received: (incoming) => events.push(...incoming) });
  const matches = () =>
    events
      .filter(([name]) => name === 'matchReady')
      .map(([, data]) => data as { matchId: string; withAi?: boolean });
  await practice.goto(process.env.SKADI_URL!);
  await authUi(practice).getByLabel('Email', { exact: true }).fill(person.email);
  await authUi(practice).getByLabel('Password', { exact: true }).fill(person.password);
  await authUi(practice).getByRole('button', { name: 'Log in', exact: true }).click();
  await canvasUi(practice).getByRole('button', { name: 'Common lobby', exact: true }).click();
  await canvasUi(practice).getByRole('button', { name: 'Play with AI', exact: true }).click();
  await expect.poll(() => matches().length).toBe(1);
  const first = matches()[0];
  expect(first.withAi).toBe(true);
  await expect(
    canvasUi(practice).getByRole('status', { name: 'Loading…', exact: true })
  ).toBeHidden({ timeout: 20_000 });
  await clickHud(practice, 'Ready to play');
  await expect.poll(() => events.some(([name]) => name === 'handReady')).toBe(true);

  // Close the only player connection; the server's real 30-second timer must expire.
  await practice.close();
  await page.waitForTimeout(31_000);

  const lobbyEntries = events.filter(([name]) => name === 'lobbyEntered').length;
  await page.goto(process.env.SKADI_URL!);
  await canvasUi(page).getByRole('button', { name: 'Common lobby', exact: true }).click();
  await expect(
    canvasUi(page).getByRole('button', { name: 'Play with AI', exact: true })
  ).toBeVisible();
  await expect
    .poll(() => events.filter(([name]) => name === 'lobbyEntered').length)
    .toBeGreaterThan(lobbyEntries);
  await canvasUi(page).getByRole('button', { name: 'Play with AI', exact: true }).click();
  await expect.poll(() => matches().length).toBe(2);
  expect(matches()[1]).toEqual(expect.objectContaining({ withAi: true }));
  expect(matches()[1].matchId).not.toBe(first.matchId);
  await expect(page.locator('.gameTable canvas')).toBeVisible();
});

test('SKADI-001: Player starts a practice game with three policy bots', async ({
  page,
  request,
}) => {
  test.setTimeout(420_000);
  await page.setViewportSize({ width: 960, height: 720 });
  const [person] = await createTestAccounts(request, 1);
  const events: Array<[string, unknown]> = [];
  const startedAt = Date.now();
  const sceneErrors: string[] = [];
  page.on('pageerror', (error) => sceneErrors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error' && message.text().includes('Thrown exception'))
      sceneErrors.push(message.text());
  });
  observeSkadiSocket(page, {
    sent: (outgoing) => {
      for (const [name, data] of outgoing)
        if (['pass', 'discardTile', 'confirm'].includes(name)) events.push([`sent:${name}`, data]);
    },
    received: (incoming) => events.push(...incoming),
  });

  const attachGameEvents = async (error: unknown) => {
    const recent = events
      .filter(([name]) =>
        [
          'gameSnapshot',
          'tileTaken',
          'tileDiscarded',
          'endOfRoundConfirmation',
          'sent:pass',
          'sent:discardTile',
          'sent:confirm',
        ].includes(name)
      )
      .slice(-25);
    const path = test.info().outputPath('recent-game-events.json');
    await writeFile(path, JSON.stringify(recent));
    await test.info().attach('recent-game-events', { path, contentType: 'application/json' });
    throw error;
  };

  const handledDraws = new Set<number>();
  const latestDraw = () => {
    const data = [...events].reverse().find(([name]) => name === 'tileTaken')?.[1] as
      | {
          action: { requestId: number; tilesRemaining?: number; status: { takenTile: number } };
        }
      | undefined;
    return data?.action;
  };
  const hasDraw = () => {
    const draw = latestDraw();
    return !!draw && !handledDraws.has(draw.requestId);
  };
  const discardDrawnTile = async () => {
    const count = events.filter(([name]) => name === 'sent:discardTile').length;
    const draw = latestDraw()!;
    expect(draw.requestId).toBeGreaterThan(0);
    expect(typeof draw.tilesRemaining).toBe('number');
    if (await page.locator('script[src*="/@vite/client"]').count()) {
      // Inspect the same resource module as the running scene after Vite refreshes.
      const modules = await skadiSceneModules(page);
      // Check the real development server and painted texture before sending a discard.
      await expect
        .poll(
          () =>
            page.evaluate(
              async (paths) => {
                const { res } = await import(paths.resources);
                const { inspectWallCount } = await import(paths.inspection);
                return res.mat.table ? inspectWallCount(res.mat.table.getScene()) : undefined;
              },
              {
                resources: modules.resources,
                inspection: '/app/testing/sceneInspection.ts',
              }
            ),
          { timeout: 20_000 }
        )
        .toBe(draw.tilesRemaining);
    }
    // This practice case never calls: the separated draw occupies one fixed slot
    // in the aspect-preserving canvas. Pick it through normal input in production too.
    await expect
      .poll(
        async () => {
          if (events.filter(([name]) => name === 'sent:discardTile').length > count) return true;
          const box = await page.locator('.gameTable canvas').boundingBox();
          if (!box) return false;
          await page.mouse.click(box.x + box.width * 0.8324, box.y + box.height * 0.9147);
          return events.filter(([name]) => name === 'sent:discardTile').length > count;
        },
        { timeout: 20_000, intervals: [300, 500] }
      )
      .toBe(true);
    const sent = [...events].reverse().find(([name]) => name === 'sent:discardTile')![1] as {
      tile: number;
    };
    expect(sent.tile).toBe(draw.status.takenTile);
    handledDraws.add(draw.requestId);
    expect(events.filter(([name]) => name === 'sent:discardTile').length).toBe(count + 1);
    if ((count + 1) % 4 === 0)
      console.log(`Canvas discards: ${count + 1}, elapsed ${Date.now() - startedAt}ms`);
  };

  await test.step('Log in and join the common lobby', async () => {
    await page.goto(process.env.SKADI_URL!);
    await authUi(page).getByLabel('Email', { exact: true }).fill(person.email);
    await authUi(page).getByLabel('Password', { exact: true }).fill(person.password);
    await authUi(page).getByRole('button', { name: 'Log in', exact: true }).click();
    await canvasUi(page).getByRole('button', { name: 'Common lobby', exact: true }).click();
    await expect(
      canvasUi(page).getByRole('button', { name: 'Play with AI', exact: true })
    ).toBeVisible();
    await expect.poll(() => events.some(([name]) => name === 'lobbyEntered')).toBe(true);
  });

  await test.step('Start AI matchmaking and receive the dealt table', async () => {
    await canvasUi(page).getByRole('button', { name: 'Play with AI', exact: true }).click();
    await expect(page.locator('.gameTable canvas')).toBeVisible();
    await expect(canvasUi(page).getByRole('status', { name: 'Loading…', exact: true })).toBeHidden({
      timeout: 20_000,
    });
    await expect(canvasUi(page).getByText('Eidolon 1', { exact: true })).toBeVisible();
    await expect(canvasUi(page).getByText('Eidolon 2', { exact: true })).toBeVisible();
    await expect(canvasUi(page).getByText('Eidolon 3', { exact: true })).toBeVisible();
    expect(sceneErrors).toEqual([]);
    await expect(
      canvasUi(page).getByRole('button', { name: 'Discard drawn tile', exact: true })
    ).toHaveCount(0);
    expect(hasDraw()).toBe(false);
    await page.screenshot({ path: test.info().outputPath('greeting.png') });
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.locator('.gameTable canvas')).toBeVisible();
    await expect(
      canvasUi(page).getByRole('dialog', { name: 'Landscape orientation required' })
    ).toHaveCount(0);
    await page.setViewportSize({ width: 960, height: 720 });
    await expect(page.locator('.gameTable canvas')).toBeVisible();
    await expect(
      canvasUi(page).getByRole('dialog', { name: 'Landscape orientation required' })
    ).toHaveCount(0);
    await clickHud(page, 'Ready to play');
    await expect.poll(hasDraw).toBe(true);
    await expect.poll(() => events.some(([name]) => name === 'gameSnapshot')).toBe(true);
  });

  await test.step('Play up to three turns and observe AI responses', async () => {
    for (let turn = 0; turn < 3; turn++) {
      if (
        await canvasUi(page)
          .getByRole('button', { name: 'Continue to next round', exact: true })
          .isVisible()
      )
        break;
      await discardDrawnTile().catch(attachGameEvents);
      await expect
        .poll(
          async () => {
            if (
              hasDraw() ||
              (await canvasUi(page)
                .getByRole('button', { name: 'Continue to next round', exact: true })
                .isVisible())
            )
              return true;
            const pass = canvasUi(page).getByText('Pass', { exact: true });
            if ((await pass.isVisible()) && (await pass.isEnabled())) await clickHud(page, 'Pass');
            return false;
          },
          { timeout: 15_000, intervals: [100, 200, 500] }
        )
        .toBe(true)
        .catch(attachGameEvents);
    }
    const botDiscards = events.filter(
      ([name, data]) =>
        name === 'tileDiscarded' &&
        [-1, -2, -3].includes((data as { action: { player: number } }).action.player)
    ).length;
    expect(botDiscards > 0 || events.some(([name]) => name === 'endOfRoundConfirmation')).toBe(
      true
    );
    expect(sceneErrors).toEqual([]);
    const unavailable = new Set(
      events.flatMap(([name, data]) => {
        if (name !== 'tileDiscarded') return [];
        const { action } = data as { action: ActionEgressTileDiscarded & { requestId?: number } };
        const status = action.status;
        const offered = (value: boolean | number[][]) =>
          Array.isArray(value) ? value.length > 0 : value;
        return !(status.canRon && !status.isFuriten) &&
          !status.canKan &&
          !offered(status.canPon) &&
          !offered(status.canChi)
          ? [action.requestId]
          : [];
      })
    );
    for (const [name, data] of events.filter(([event]) => event.startsWith('sent:'))) {
      const reference = (data as { inResponseTo: { requestId: number } }).inResponseTo;
      expect(reference).toEqual({ requestId: expect.any(Number) });
      if (name === 'sent:pass') expect(unavailable.has(reference.requestId)).toBe(false);
    }
    await expect(canvasUi(page).getByText('Eidolon 1', { exact: true })).toBeVisible();
  });

  await test.step('Finish a round and deal the next round', async () => {
    const nextRound = canvasUi(page).getByRole('button', {
      name: 'Continue to next round',
      exact: true,
    });
    await expect
      .poll(
        async () => {
          if (await nextRound.isVisible()) return true;
          if (hasDraw()) await discardDrawnTile();
          else {
            const pass = canvasUi(page).getByText('Pass', { exact: true });
            if ((await pass.isVisible()) && (await pass.isEnabled())) await clickHud(page, 'Pass');
          }
          return false;
        },
        { timeout: 300_000, intervals: [100, 200, 500] }
      )
      .toBe(true)
      .catch(attachGameEvents);
    const previousDeals = events.filter(([name]) => name === 'handReady').length;
    await clickHud(page, 'Continue to next round');
    await expect
      .poll(() => events.filter(([name]) => name === 'handReady').length)
      .toBeGreaterThan(previousDeals);
    await expect(nextRound).toBeHidden();
    expect(sceneErrors).toEqual([]);
  });

  await test.step('Reload and resume the same practice game', async () => {
    const initial = events.find(([name]) => name === 'gameSnapshot')?.[1] as { matchId: string };
    const previousCount = events.filter(([name]) => name === 'gameSnapshot').length;
    await page.reload();
    await expect(page.locator('.gameTable canvas')).toBeVisible();
    await expect(canvasUi(page).getByRole('status', { name: 'Loading…', exact: true })).toBeHidden({
      timeout: 20_000,
    });
    await expect(canvasUi(page).getByText('Eidolon 1', { exact: true })).toBeVisible();
    await expect
      .poll(() => events.filter(([name]) => name === 'gameSnapshot').length)
      .toBeGreaterThan(previousCount);
    const latest = [...events].reverse().find(([name]) => name === 'gameSnapshot')?.[1] as {
      matchId: string;
    };
    expect(latest.matchId).toBe(initial.matchId);
    expect(sceneErrors).toEqual([]);
    await page.screenshot({ path: 'test-results/skadi-ai.png', fullPage: true });
  });
});
