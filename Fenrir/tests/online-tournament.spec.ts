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
import { test, addonContext } from './utils/addon-test';
import { createPantheonEvent } from './utils/pantheon-event';
import { canvasUi, expect } from './utils/skadi-canvas';
import { interfaceControls, clickInterface, interfaceScreen } from './utils/skadi-interface';
import { skadiStoreModule } from './utils/skadi-hud';

test.use({ actionTimeout: 15000, navigationTimeout: 30000 });

test('SKADI-104: online tournament uses seated readiness and non-login bot players', async ({
  browser,
  request,
}, info) => {
  test.setTimeout(150_000);
  const people = await test.step('Create participants', () => createTestAccounts(request, 2));
  const organizer = await addonContext(browser, { viewport: { width: 1280, height: 800 } });
  const participant = await addonContext(browser, { viewport: { width: 1280, height: 800 } });
  const secondParticipant = await addonContext(browser, { viewport: { width: 1280, height: 800 } });
  const errors: string[] = [];
  try {
    const setup = await organizer.newPage();
    const event = await test.step('Create and register online tournament', () =>
      createPantheonEvent(setup, people, undefined, true));
    await setup.getByTestId('forseti-players-add-tournament-bots').click();
    await expect(setup.getByTestId(/^forseti-players-row-\d+$/)).toHaveCount(4);
    await setup.reload();
    await expect(setup.getByTestId(/^forseti-players-row-\d+$/)).toHaveCount(4);
    const game = await participant.newPage();
    game.on('pageerror', (error) => errors.push(error.message));
    await game.goto(process.env.SKADI_URL!);
    await interfaceScreen(game, 'login');
    await chooseLogin(game);
    await authUi(game).getByLabel('Email', { exact: true }).fill(people[0].email);
    await authUi(game).getByLabel('Password', { exact: true }).fill(people[0].password);
    await clickInterface(game, 'login-submit');
    await interfaceScreen(game, 'home');
    await clickInterface(game, 'event-lobbies');
    await interfaceScreen(game, 'events');
    await clickInterface(game, 'event-' + event.id);
    await interfaceScreen(game, 'lobby');
    const ready = canvasUi(game).getByRole('button', { name: 'Ready', exact: true });
    await expect(ready).toBeVisible();
    await expect(ready).toBeDisabled();
    await expect(
      canvasUi(game).getByRole('button', { name: 'Join match', exact: true })
    ).toHaveCount(0);
    await setup.goto(`${process.env.FORSETI_URL}/event/${event.id}/games`);
    await expect(setup.getByTestId('forseti-online-sessions')).toContainText(
      'Unfinished sessions: 0'
    );
    await expect(setup.getByTestId('forseti-tournament-random-seating-open')).toBeEnabled();
    await expect(setup.getByTestId('forseti-tournament-swiss-seating-open')).toBeDisabled();
    await setup.getByTestId('forseti-tournament-random-seating-open').click();
    await setup.getByTestId('forseti-tournament-random-seating-confirm').click();
    await expect(ready).toBeEnabled({ timeout: 30_000 });
    const seatedControls = await interfaceControls(game);
    const readyBounds = seatedControls.find(
      (control) => control.name === 'tournament-ready'
    )!.bounds;
    const watchBounds = seatedControls.find((control) => control.name === 'watch-games')!.bounds;
    expect(readyBounds.x).toBe(watchBounds.x);
    expect(readyBounds.y).toBeGreaterThan(watchBounds.y + watchBounds.height);
    expect(seatedControls.some((control) => control.name === 'tournament-status')).toBe(false);
    await expect(setup.getByTestId('forseti-online-sessions')).toContainText(
      'Unfinished sessions: 1'
    );
    const controls = await interfaceControls(game);
    expect(controls.filter((c) => c.name.startsWith('tournament-player-'))).toHaveLength(4);
    expect(
      controls.filter((c) => c.name.startsWith('tournament-seat-status-') && c.label === 'Bot')
    ).toHaveLength(2);
    await game.screenshot({ path: info.outputPath('online-tournament-ready.png') });
    await ready.click();
    const confirmed = canvasUi(game).getByRole('button', { name: 'Ready ✓', exact: true });
    await expect(confirmed).toBeEnabled();
    expect(
      (await interfaceControls(game)).find((control) => control.name === 'watch-games')!.enabled
    ).toBe(false);
    await confirmed.click();
    await expect(ready).toBeEnabled();
    expect(
      (await interfaceControls(game)).find((control) => control.name === 'watch-games')!.enabled
    ).toBe(true);
    await setup.getByTestId('forseti-tournament-start-timer-open').click();
    await setup.getByTestId('forseti-tournament-start-timer-confirm').click();
    await expect
      .poll(async () =>
        Number(
          (await interfaceControls(game)).find(
            (control) => control.name === 'tournament-ready-seconds'
          )?.text ?? 0
        )
      )
      .toBeGreaterThan(0);
    await ready.click();
    await expect(confirmed).toBeEnabled();
    await confirmed.click();
    await expect(ready).toBeEnabled();
    expect(
      (await interfaceControls(game)).find((control) => control.name === 'watch-games')!.enabled
    ).toBe(false);
    await game.screenshot({ path: info.outputPath('online-tournament-unready.png') });
    await ready.click();
    await expect(confirmed).toBeEnabled();
    const secondGame = await secondParticipant.newPage();
    secondGame.on('pageerror', (error) => errors.push(error.message));
    await secondGame.goto(process.env.SKADI_URL!);
    await interfaceScreen(secondGame, 'login');
    await chooseLogin(secondGame);
    await authUi(secondGame).getByLabel('Email', { exact: true }).fill(people[1].email);
    await authUi(secondGame).getByLabel('Password', { exact: true }).fill(people[1].password);
    await clickInterface(secondGame, 'login-submit');
    await interfaceScreen(secondGame, 'home');
    await clickInterface(secondGame, 'event-lobbies');
    await interfaceScreen(secondGame, 'events');
    await clickInterface(secondGame, 'event-' + event.id);
    await interfaceScreen(secondGame, 'lobby');
    await canvasUi(secondGame).getByRole('button', { name: 'Ready', exact: true }).click();
    const module = await skadiStoreModule(game);
    const state = () =>
      game.evaluate(async (path) => {
        const { store } = await import(path);
        const client = store.redux.getState();
        return {
          match: client.currentMatchId,
          bots: client.currentBotPlayers,
          players: client.currentRound.tableState.players,
          greeting: client.currentGame.greeting,
          hand: client.currentRound.hand.length,
        };
      }, module);
    await expect.poll(async () => (await state()).match, { timeout: 30_000 }).toBeTruthy();
    await expect
      .poll(async () => (await state()).hand, { timeout: 30_000 })
      .toBeGreaterThanOrEqual(13);
    expect((await state()).bots).toHaveLength(2);
    expect((await state()).players).toContain(people[0].id);
    expect((await state()).greeting).toBeUndefined();
    await expect(canvasUi(game).getByText('Loading…', { exact: true })).toHaveCount(0, {
      timeout: 60_000,
    });
    await expect(
      canvasUi(game).getByRole('button', { name: 'Copy watch link', exact: true })
    ).toBeVisible({ timeout: 60_000 });
    await game.screenshot({ path: info.outputPath('online-tournament-started.png') });
    const progress = setup.getByTestId(/^forseti-online-session-/);
    await expect(progress).toHaveCount(1);
    await expect(progress).toContainText(people[0].title);
    await expect(progress).toContainText('東1');
    await expect(progress).toContainText('Honba: 0');
    await setup.screenshot({ path: info.outputPath('online-tournament-progress.png') });
    expect(errors).toEqual([]);
  } finally {
    await Promise.allSettled([participant.close(), secondParticipant.close(), organizer.close()]);
  }
});

test('free tournament invitations admit signed-in players and register the live lobby once', async ({
  browser,
  request,
}) => {
  test.setTimeout(150_000);
  const people = await createTestAccounts(request, 3);
  const organizer = await addonContext(browser);
  const first = await addonContext(browser);
  const second = await addonContext(browser);
  const anonymous = await addonContext(browser);
  let eventId = 0;
  try {
    const setup = await organizer.newPage();
    const event = await createPantheonEvent(setup, people, undefined, true, true);
    eventId = event.id;
    await expect(setup.getByTestId(/^forseti-players-row-\d+$/)).toHaveCount(0);
    const game = await first.newPage();
    await game.goto(`${process.env.SKADI_URL}/?lobby=${event.id}`);
    await interfaceScreen(game, 'login');
    await chooseLogin(game);
    await authUi(game).getByLabel('Email', { exact: true }).fill(people[0].email);
    await authUi(game).getByLabel('Password', { exact: true }).fill(people[0].password);
    await clickInterface(game, 'login-submit');
    await interfaceScreen(game, 'lobby');
    const storeModule = await skadiStoreModule(game);
    await expect
      .poll(
        async () =>
          game.evaluate(async (path) => {
            const { store } = await import(path);
            const state = store.redux.getState();
            return {
              lobby: state.lobby?.current,
              blocked: !!state.lobbyEnterError,
              tournament: state.tournamentLobby,
            };
          }, storeModule),
        { timeout: 30_000 }
      )
      .toMatchObject({ lobby: event.id, blocked: false, tournament: { isTournament: true } });
    await expect(canvasUi(game).getByRole('button', { name: 'Ready', exact: true })).toBeDisabled();
    const other = await second.newPage();
    await other.goto(process.env.SKADI_URL!);
    await interfaceScreen(other, 'login');
    await chooseLogin(other);
    await authUi(other).getByLabel('Email', { exact: true }).fill(people[1].email);
    await authUi(other).getByLabel('Password', { exact: true }).fill(people[1].password);
    await clickInterface(other, 'login-submit');
    await interfaceScreen(other, 'home');
    await clickInterface(other, 'event-lobbies');
    await interfaceScreen(other, 'events');
    await clickInterface(other, 'event-' + event.id);
    await interfaceScreen(other, 'lobby');
    // Duplicate tabs still represent a single registered player.
    const duplicate = await first.newPage();
    await duplicate.goto(`${process.env.SKADI_URL}/?lobby=${event.id}`);
    // This tab restores its session through a complete cold startup.
    await interfaceScreen(duplicate, 'lobby', 30_000);
    const guest = await anonymous.newPage();
    await guest.goto(`${process.env.SKADI_URL}/?lobby=${event.id}`);
    await interfaceScreen(guest, 'login');
    await chooseLogin(guest, 'guest');
    await expect(authUi(guest).getByRole('alert')).toContainText(
      'Sign in to enter tournament lobbies.'
    );
    await interfaceScreen(guest, 'login');
    await setup.getByTestId('forseti-players-register-lobby').click();
    await expect(setup.getByTestId(/^forseti-players-row-\d+$/)).toHaveCount(2);
    await expect(setup.getByTestId(`forseti-players-row-${people[2].id}`)).toHaveCount(0);
    await setup.getByTestId('forseti-players-register-lobby').click();
    await expect(setup.getByTestId(/^forseti-players-row-\d+$/)).toHaveCount(2);
    await setup.getByTestId('forseti-players-add-tournament-bots').click();
    await expect(setup.getByTestId(/^forseti-players-row-\d+$/)).toHaveCount(4);
    await setup.goto(`${process.env.FORSETI_URL}/event/${event.id}/games`);
    await setup.getByTestId('forseti-tournament-random-seating-open').click();
    await setup.getByTestId('forseti-tournament-random-seating-confirm').click();
    await expect(canvasUi(game).getByRole('button', { name: 'Ready', exact: true })).toBeEnabled({
      timeout: 30_000,
    });
    await expect(canvasUi(other).getByRole('button', { name: 'Ready', exact: true })).toBeEnabled({
      timeout: 30_000,
    });
  } finally {
    if (eventId) {
      const authorization = await request.post(`${process.env.FREY_URL}/v2/common.Frey/Authorize`, {
        data: { email: people[0].email, password: people[0].password },
      });
      const credentials = await authorization.json();
      await request.post(`${process.env.MIMIR_URL}/v2/common.Mimir/FinishEvent`, {
        headers: {
          'X-Current-Person-Id': String(credentials.personId),
          'X-Auth-Token': credentials.authToken,
        },
        data: { eventId },
      });
    }
    await Promise.allSettled([organizer.close(), first.close(), second.close(), anonymous.close()]);
  }
});
