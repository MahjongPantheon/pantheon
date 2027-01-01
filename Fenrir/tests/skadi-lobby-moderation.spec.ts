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

import { randomUUID } from 'node:crypto';
import type { Page } from '@playwright/test';
import { test, addonContext } from './utils/addon-test';
import { canvasUi, expect } from './utils/skadi-canvas';
import { createPantheonEvent } from './utils/pantheon-event';
import {
  authUi,
  chooseLogin,
  createReturningSkadiAccounts as createTestAccounts,
} from './utils/skadi-auth';
import { clickInterface, interfaceControls, interfaceScreen } from './utils/skadi-interface';
import { skadiStoreModule } from './utils/skadi-hud';
import { withScreenshotsOnTestFail } from './utils/screenshots';

withScreenshotsOnTestFail();
test.use({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
async function dispatch(page: Page, action: { type: string; payload: unknown }) {
  await page.evaluate(
    async ({ path, action: incoming }) => {
      (await import(path)).store.dispatch(incoming);
    },
    { path: await skadiStoreModule(page), action }
  );
}
async function state(page: Page) {
  return page.evaluate(
    async (path) => {
      const current = (await import(path)).store.redux.getState();
      return {
        moderation: current.lobbyChatModeration,
        players: current.lobbyOnlinePlayers,
        loading: current.lobbyPlayersLoading,
        chat: current.lobbyChatMessages,
        error: current.lobbyChatError,
      };
    },
    await skadiStoreModule(page)
  );
}

test('a long alphabetical player list scrolls independently and hides portrait and corner actions until closed', async ({
  page,
}) => {
  await page.goto(
    new URL('/screen-preview?embedded=1&screen=event-lobby', process.env.SKADI_URL).href
  );
  await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
  const visible = async (name: string) =>
    (await interfaceControls(page)).some((item) => item.name === name && item.visible);
  await expect.poll(() => visible('menu-portrait')).toBe(true);
  await expect.poll(() => visible('shop-open')).toBe(false);
  await expect.poll(() => visible('characters-open')).toBe(true);
  await clickInterface(page, 'lobby-online-players-open');
  await expect(
    canvasUi(page).getByRole('region', { name: 'Online players', exact: true })
  ).toBeVisible();
  for (const name of ['menu-portrait', 'shop-open', 'characters-open'])
    await expect.poll(() => visible(name)).toBe(false);
  await expect(
    canvasUi(page).getByRole('button', { name: 'Mute alpha', exact: true })
  ).toBeVisible();
  const names = await page.evaluate(async () => {
    const path = '/app/testing/sceneInspection.ts';
    return (await import(path))
      .currentScene()
      .state()
      .onlinePlayers.map((player: { name: string }) => player.name);
  });
  expect(names.slice(0, 3)).toEqual(['alpha', 'Beta', 'Player 1']);
  expect(names.indexOf('Player 2')).toBeLessThan(names.indexOf('Player 10'));
  await clickInterface(page, 'lobby-player-103-mute');
  await expect(
    canvasUi(page).getByRole('button', { name: 'Unmute alpha', exact: true })
  ).toBeVisible();
  const controls = await interfaceControls(page);
  const thumb = controls.find((item) => item.name === 'lobby-online-players-scrollbar-thumb')!;
  const chat = controls
    .filter((item) => item.name.startsWith('chat-message-'))
    .map((item) => item.bounds.y);
  const area = controls.find((item) => item.name === 'lobby-online-players')!.bounds;
  await page.mouse.move(area.x + 120, area.y + area.height - 70);
  await page.mouse.down();
  await page.mouse.move(area.x + 120, area.y + 160, { steps: 12 });
  await page.mouse.up();
  await expect
    .poll(
      async () =>
        (await interfaceControls(page)).find(
          (item) => item.name === 'lobby-online-players-scrollbar-thumb'
        )?.bounds.y ?? 0
    )
    .toBeGreaterThan(thumb.bounds.y);
  expect(
    (await interfaceControls(page))
      .filter((item) => item.name.startsWith('chat-message-'))
      .map((item) => item.bounds.y)
  ).toEqual(chat);
  await page.screenshot({ path: test.info().outputPath('scrollable-online-players.png') });
  await clickInterface(page, 'lobby-online-players-close');
  await expect.poll(() => visible('menu-portrait')).toBe(true);
  await expect.poll(() => visible('shop-open')).toBe(false);
  await expect.poll(() => visible('characters-open')).toBe(true);
});

for (const mobile of [false, true]) {
  test.describe(`matchmaking chat spacing on ${mobile ? 'mobile' : 'desktop'}`, () => {
    test.use({
      isMobile: mobile,
      hasTouch: mobile,
      userAgent: mobile
        ? 'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36'
        : undefined,
    });
    test('chat and composer stay clear of the matchmaking notice', async ({ page }) => {
      await page.goto(
        new URL('/screen-preview?embedded=1&screen=event-lobby', process.env.SKADI_URL).href
      );
      await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
      const before = (await interfaceControls(page)).find(
        (control) => control.name === 'lobby-chat'
      )!.bounds;
      await clickInterface(page, 'join-match');
      const ui = canvasUi(page);
      await expect(
        ui.getByRole('status', { name: 'Matchmaking in progress', exact: true })
      ).toBeVisible();
      const controls = await interfaceControls(page);
      const notice = controls.find((control) => control.name === 'matchmaking-status')!.bounds;
      for (const name of ['lobby-panel', 'lobby-chat']) {
        const bounds = controls.find((control) => control.name === name)!.bounds;
        expect(bounds.y + bounds.height).toBeLessThan(notice.y);
      }
      if (!mobile) {
        for (const control of [
          ui.getByLabel('Message', { exact: true }),
          ui.getByRole('button', { name: '➤', exact: true }),
        ]) {
          const bounds = await control.boundingBox();
          expect(bounds.y + bounds.height).toBeLessThan(notice.y);
        }
      }
      const chat = controls.find((control) => control.name === 'lobby-chat')!.bounds;
      expect(chat.height).toBeLessThan(before.height);
      await page.screenshot({ path: test.info().outputPath('chat-matchmaking-spacing.png') });
      await ui.getByRole('button', { name: 'Cancel', exact: true }).click();
      await expect(
        ui.getByRole('status', { name: 'Matchmaking in progress', exact: true })
      ).toBeHidden();
      const restored = (await interfaceControls(page)).find(
        (control) => control.name === 'lobby-chat'
      )!.bounds;
      expect(restored.height).toBeCloseTo(before.height, 0);
    });
  });
}

test('event administrators enforce reversible server-side chat mutes across reconnects', async ({
  browser,
  request,
}) => {
  test.setTimeout(180000);
  const people = await createTestAccounts(request, 3);
  const contexts = await Promise.all(
    people.map(() =>
      addonContext(browser, { viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' })
    )
  );
  try {
    const setup = await contexts[0].newPage();
    const event = await createPantheonEvent(setup, people);
    const suffix = randomUUID().replaceAll('-', '').slice(0, 6);
    const nicknames = ['Zulu', 'alpha', 'Beta'].map((name) => name + suffix);
    for (const [index, person] of people.entries()) {
      const base = process.env.FREY_URL!.replace(/\/$/, '') + '/v2/common.Frey/';
      const authorization = await request.post(base + 'Authorize', {
        data: { email: person.email, password: person.password },
      });
      await expect(authorization).toBeOK();
      const identity = await authorization.json();
      await expect(
        await request.post(base + 'UpdateOnlineNickname', {
          headers: {
            'X-Current-Person-Id': String(identity.personId),
            'X-Auth-Token': identity.authToken,
          },
          data: { nickname: nicknames[index] },
        })
      ).toBeOK();
    }
    const openLobby = async (index: number) => {
      const page = await contexts[index].newPage();
      await page.goto(process.env.SKADI_URL!);
      await expect
        .poll(async () => page.evaluate(() => window.__skadiUi?.state().screen ?? ''), {
          timeout: 30000,
        })
        .toMatch(/^(login|home)$/);
      if ((await page.evaluate(() => window.__skadiUi.state().screen)) === 'login') {
        await chooseLogin(page);
        await authUi(page).getByLabel('Email', { exact: true }).fill(people[index].email);
        await authUi(page).getByLabel('Password', { exact: true }).fill(people[index].password);
        await clickInterface(page, 'login-submit');
      }
      await interfaceScreen(page, 'home');
      await clickInterface(page, 'event-lobbies');
      await interfaceScreen(page, 'events');
      await clickInterface(page, 'event-' + event.id);
      await interfaceScreen(page, 'lobby');
      return page;
    };
    const admin = await openLobby(0);
    let player = await openLobby(1);
    const other = await openLobby(2);
    await expect.poll(async () => (await state(player)).moderation?.canModerate).toBe(false);
    expect(
      (await interfaceControls(player)).some(
        (item) => item.name === 'lobby-online-players-open' && item.visible
      )
    ).toBe(false);
    await clickInterface(admin, 'lobby-online-players-open');
    await expect
      .poll(async () =>
        (await state(admin)).players?.players.map((person: { name: string }) => person.name)
      )
      .toEqual([nicknames[1], nicknames[2], nicknames[0]]);
    await dispatch(player, {
      type: 'EGRESS_LOBBY_CHAT',
      payload: { lobbyId: event.id, message: 'before_mute' },
    });
    await expect
      .poll(async () =>
        (await state(admin)).chat?.some(
          (line: { message: string }) => line.message === 'before_mute'
        )
      )
      .toBe(true);
    await clickInterface(admin, `lobby-player-${people[1].id}-mute`);
    await expect.poll(async () => (await state(player)).moderation?.muted).toBe(true);
    await expect
      .poll(
        async () =>
          (await interfaceControls(player)).find((item) => item.name === 'chat-message')?.enabled
      )
      .toBe(false);
    await expect(
      canvasUi(player).getByRole('textbox', { name: 'Message', exact: true })
    ).toBeVisible();
    await player.evaluate(
      async ({ path, lobby }) => {
        const { store } = await import(path);
        const previous = store.redux.getState().lobbyChatModeration;
        const rejected = new Promise<void>((resolve, reject) => {
          let stop = () => {};
          const timer = setTimeout(() => {
            stop();
            reject(new Error('Server did not reject muted message'));
          }, 5000);
          stop = store.redux.subscribe(() => {
            if (store.redux.getState().lobbyChatModeration !== previous) {
              clearTimeout(timer);
              stop();
              resolve();
            }
          });
        });
        store.dispatch({
          type: 'EGRESS_LOBBY_CHAT',
          payload: { lobbyId: lobby, message: 'blocked_message' },
        });
        await rejected;
      },
      { path: await skadiStoreModule(player), lobby: event.id }
    );
    expect(
      (await state(admin)).chat?.some(
        (line: { message: string }) => line.message === 'blocked_message'
      )
    ).toBe(false);
    expect((await state(player)).error).toBeFalsy();
    await expect(
      canvasUi(player).getByText('You are muted in this lobby.', { exact: true })
    ).toHaveCount(0);
    await player.close();
    player = await openLobby(1);
    await expect.poll(async () => (await state(player)).moderation?.muted).toBe(true);
    await expect
      .poll(
        async () =>
          (await interfaceControls(player)).find((item) => item.name === 'chat-message')?.enabled
      )
      .toBe(false);
    await dispatch(other, {
      type: 'EGRESS_LOBBY_MUTE',
      payload: { lobby: event.id, personId: people[0].id, muted: true },
    });
    await expect(
      canvasUi(other).getByRole('alert', {
        name: 'Only event administrators can moderate this lobby.',
        exact: true,
      })
    ).toBeVisible();
    expect((await state(admin)).moderation?.muted).toBe(false);
    await other.close();
    await expect
      .poll(
        async () =>
          (await state(admin)).players?.players.map((person: { id: number }) => person.id),
        { timeout: 12000 }
      )
      .toEqual([people[1].id, people[0].id]);
    await clickInterface(admin, `lobby-player-${people[1].id}-mute`);
    await expect.poll(async () => (await state(player)).moderation?.muted).toBe(false);
    await expect
      .poll(
        async () =>
          (await interfaceControls(player)).find((item) => item.name === 'chat-message')?.enabled
      )
      .toBe(true);
    await canvasUi(player)
      .getByRole('textbox', { name: 'Message', exact: true })
      .fill('after_unmute');
    await clickInterface(player, 'send-message');
    await expect
      .poll(async () =>
        (await state(admin)).chat?.some(
          (line: { message: string }) => line.message === 'after_unmute'
        )
      )
      .toBe(true);
    await admin.screenshot({ path: test.info().outputPath('moderated-event-chat.png') });
  } finally {
    await Promise.allSettled(contexts.map((context) => context.close()));
  }
});
