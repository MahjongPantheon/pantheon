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

import type { APIRequestContext, Page } from '@playwright/test';
import { authUi, chooseLogin, createReturningSkadiAccounts } from './utils/skadi-auth';
import { test } from './utils/addon-test';
import { canvasUi, expect } from './utils/skadi-canvas';
import { clickInterface, interfaceScreen } from './utils/skadi-interface';
import { skadiStoreModule } from './utils/skadi-hud';
import { withScreenshotsOnTestFail } from './utils/screenshots';

withScreenshotsOnTestFail();
const confirmation =
  'Matchmaking will be cancelled if you leave the lobby, do you want to continue?';
const destinations = [
  ['player-nickname', 'profile'],
  ['messages-open', 'messages'],
  ['gem-count', 'shop'],
  ['characters-open', 'characters'],
] as const;

type QueueFixture = {
  calls: string[];
  startGame(): void;
  leaveGame(): void;
  waiting(): boolean;
};
declare global {
  interface Window {
    __matchmakingNavigation: QueueFixture;
  }
}

async function setup(page: Page, request: APIRequestContext) {
  const [person] = await createReturningSkadiAccounts(request, 1);
  await page.setViewportSize({ width: 1280, height: 768 });
  await page.goto(process.env.SKADI_URL!);
  await interfaceScreen(page, 'login');
  await chooseLogin(page);
  await authUi(page).getByLabel('Email', { exact: true }).fill(person.email);
  await authUi(page).getByLabel('Password', { exact: true }).fill(person.password);
  await clickInterface(page, 'login-submit');
  await interfaceScreen(page, 'home');
  await clickInterface(page, 'common-lobby');
  await interfaceScreen(page, 'lobby');
  const modulePath = await skadiStoreModule(page);
  await expect
    .poll(() =>
      page.evaluate(
        async (path) => (await import(path)).store.redux.getState().lobby?.current,
        modulePath
      )
    )
    .toBe(0);
  // Hold the queue deterministically while keeping real menus, Redux, history,
  // account APIs and rendering. Arrival below comes from a real Njord practice game.
  await page.evaluate(async (path) => {
    const { store } = await import(path);
    const dispatch = store.dispatch.bind(store);
    const calls: string[] = [];
    window.__matchmakingNavigation = {
      calls,
      waiting: () => !!store.redux.getState().isWaitingForMatch,
      startGame: () =>
        dispatch({ type: 'EGRESS_REQUEST_MATCHMAKING', payload: { lobby: 0, withAi: true } }),
      leaveGame: () => dispatch({ type: 'EGRESS_LEAVE_AI' }),
    };
    store.redux.dispatch = (action: { type: string }) => {
      calls.push(action.type);
      if (action.type === 'EGRESS_REQUEST_MATCHMAKING') {
        dispatch({ type: 'INGRESS_MATCHMAKING_REQUESTED', payload: { lobby: 0 } });
      } else if (action.type === 'EGRESS_CANCEL_MATCHMAKING') {
        dispatch({ type: 'INGRESS_MATCHMAKING_CANCELLED', payload: { lobby: 0 } });
      } else dispatch(action);
    };
  }, modulePath);
  for (const name of ['Silver tickets: 3', 'Gold tickets: 0'])
    await expect(canvasUi(page).getByRole('button', { name, exact: true })).toBeEnabled();
  await clickInterface(page, 'join-match');
  expect(await page.evaluate(() => window.__matchmakingNavigation.calls)).toContain(
    'EGRESS_REQUEST_MATCHMAKING'
  );
  await expect(
    canvasUi(page).getByRole('status', { name: 'Matchmaking in progress', exact: true })
  ).toBeVisible();
  for (const name of ['Silver tickets: 3', 'Gold tickets: 0'])
    await expect(canvasUi(page).getByRole('button', { name, exact: true })).toBeDisabled();
}

test('queued matchmaking survives all account screens and asks before leaving the lobby', async ({
  page,
  request,
}) => {
  test.setTimeout(120000);
  await setup(page, request);
  const ui = canvasUi(page);
  for (const [index, [button, screen]] of destinations.entries()) {
    await clickInterface(page, button);
    await interfaceScreen(page, screen);
    await expect(
      ui.getByRole('status', { name: 'Matchmaking in progress', exact: true })
    ).toBeVisible();
    if (index % 2) await page.evaluate(() => history.back());
    else await ui.getByRole('button', { name: 'Back', exact: true }).click();
    await interfaceScreen(page, 'lobby');
    await expect(ui.getByRole('button', { name: 'Cancel', exact: true })).toBeEnabled();
    expect(await page.evaluate(() => window.__matchmakingNavigation.waiting())).toBe(true);
  }
  expect(await page.evaluate(() => window.__matchmakingNavigation.calls)).not.toContain(
    'EGRESS_ENTER_LOBBY'
  );
  expect(await page.evaluate(() => window.__matchmakingNavigation.calls)).not.toContain(
    'EGRESS_CANCEL_MATCHMAKING'
  );
  await ui.getByRole('button', { name: 'Cancel', exact: true }).click();
  for (const name of ['Silver tickets: 3', 'Gold tickets: 0'])
    await expect(ui.getByRole('button', { name, exact: true })).toBeEnabled();
  await clickInterface(page, 'join-match');
  for (const name of ['Silver tickets: 3', 'Gold tickets: 0'])
    await expect(ui.getByRole('button', { name, exact: true })).toBeDisabled();
  await ui.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(ui.getByRole('dialog', { name: confirmation, exact: true })).toBeVisible();
  await ui.getByRole('button', { name: 'Stay in lobby', exact: true }).click();
  await interfaceScreen(page, 'lobby');
  expect(await page.evaluate(() => window.__matchmakingNavigation.waiting())).toBe(true);
  await page.evaluate(() => history.back());
  await expect(ui.getByRole('dialog', { name: confirmation, exact: true })).toBeVisible();
  await page.screenshot({ path: test.info().outputPath('leave-matchmaking.png') });
  await ui.getByRole('button', { name: 'Leave lobby', exact: true }).click();
  await interfaceScreen(page, 'home');
  await expect(
    ui.getByRole('status', { name: 'Matchmaking in progress', exact: true })
  ).toBeHidden();
  expect(
    await page.evaluate(
      () =>
        window.__matchmakingNavigation.calls.filter((type) => type === 'EGRESS_CANCEL_MATCHMAKING')
          .length
    )
  ).toBe(2);
  for (const name of ['Silver tickets: 3', 'Gold tickets: 0'])
    await expect(ui.getByRole('button', { name, exact: true })).toBeEnabled();
});

for (const [button, screen] of [...destinations, ['confirmation', 'lobby']] as const) {
  test(`a match opens the game from ${screen === 'lobby' ? 'the leave confirmation' : screen}`, async ({
    page,
    request,
  }) => {
    test.setTimeout(90000);
    await setup(page, request);
    const ui = canvasUi(page);
    if (button === 'confirmation') {
      await ui.getByRole('button', { name: 'Back', exact: true }).click();
      await expect(ui.getByRole('dialog', { name: confirmation, exact: true })).toBeVisible();
    } else {
      await clickInterface(page, button);
      await interfaceScreen(page, screen);
    }
    try {
      await page.evaluate(() => window.__matchmakingNavigation.startGame());
      await expect(page.locator('.gameTable canvas')).toBeVisible({ timeout: 30000 });
      await expect(ui.getByRole('dialog', { name: confirmation, exact: true })).toBeHidden();
      await expect(
        ui.getByRole('status', { name: 'Matchmaking in progress', exact: true })
      ).toBeHidden();
    } finally {
      await page.evaluate(() => window.__matchmakingNavigation.leaveGame());
      await interfaceScreen(page, 'home');
    }
  });
}
