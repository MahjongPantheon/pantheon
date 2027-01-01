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

import type { Page, APIRequestContext } from '@playwright/test';
import { test, addonContext } from './utils/addon-test';
import { canvasUi, expect } from './utils/skadi-canvas';
import { authUi, chooseLogin, createReturningSkadiAccounts } from './utils/skadi-auth';
import { interfaceControls, clickInterface } from './utils/skadi-interface';
import { skadiStoreModule } from './utils/skadi-hud';
import type { FriendlyRoom } from '../../Common/friendlyMatch';
import type { OnlineAccount } from '../../Common/tsclients/proto/frey.pb';
import type { GamingProfile } from '../../Common/tsclients/proto/mimir.pb';

const roomState = async (page: Page) =>
  page.evaluate(
    async (path) => {
      const { store } = await import(path);
      const s = store.redux.getState();
      return {
        room: s.friendlyRoom as FriendlyRoom | undefined,
        failure: s.friendlyFailure,
        pending: s.friendlyPending,
        connected: s.connection?.connected,
        playerId: s.auth?.playerId as number | undefined,
        matchId: s.currentMatchId as string | undefined,
        players: s.currentRound.tableState.players as number[],
        bots: s.currentBotPlayers,
        handLength: s.currentRound.hand.length,
      };
    },
    await skadiStoreModule(page)
  );
async function rpc<T>(
  request: APIRequestContext,
  page: Page,
  service: 'Frey' | 'Mimir',
  method: string,
  data = {}
): Promise<T> {
  const credentials = await page.evaluate(async () => {
    const path = '/app/storage.ts';
    const { storage } = await import(path);
    return { personId: storage.getPersonId(), token: storage.getAuthToken() };
  });
  const response = await request.post(
    new URL(`/v2/common.${service}/${method}`, process.env[service.toUpperCase() + '_URL']).href,
    {
      data,
      headers: {
        'X-Current-Person-Id': String(credentials.personId),
        'X-Auth-Token': credentials.token!,
      },
    }
  );
  await expect(response).toBeOK();
  return response.json();
}

test('friendly room portraits retain the main-page face scale, fit four columns and reuse prepared artwork', async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 1280, height: 768 });
  await page.goto(
    new URL('/screen-preview?embedded=1&screen=friendly', process.env.SKADI_URL).href
  );
  await page.waitForFunction(() => !!window.__skadiUi);
  await expect
    .poll(
      async () =>
        (await interfaceControls(page)).filter((c) => c.name.startsWith('friendly-portrait-'))
          .length
    )
    .toBe(4);
  await expect
    .poll(async () => (await interfaceControls(page)).some((c) => c.name === 'friendly-background'))
    .toBe(true);
  const controls = await interfaceControls(page);
  for (let slot = 0; slot < 4; slot++) {
    const portrait = controls.find((c) => c.name === `friendly-portrait-${slot}`)!;
    const column = controls.find((c) => c.name === `friendly-slot-${slot}`)!;
    expect(portrait.metadata).toMatchObject({ faceHeight: 182.4, artworkUploads: 1 });
    expect(portrait.bounds.x).toBeGreaterThanOrEqual(column.bounds.x);
    expect(portrait.bounds.x + portrait.bounds.width).toBeLessThanOrEqual(
      column.bounds.x + column.bounds.width + 1
    );
    expect(portrait.bounds.y + portrait.bounds.height).toBe(column.bounds.y + column.bounds.height);
    const player = controls.find((c) => c.name === `friendly-player-${slot}`)!;
    expect(player.bounds.y).toBeLessThan(portrait.bounds.y + portrait.bounds.height);
    expect(controls.find((c) => c.name === `friendly-rating-${slot}`)?.text).toBe(
      `${125 * (slot + 1)} RP`
    );
  }
  expect(controls.some((c) => c.text === 'Novice')).toBe(false);
  const ready = controls.find((c) => c.name === 'friendly-ready-1')!;
  const player = controls.find((c) => c.name === 'friendly-player-1')!;
  expect(ready).toMatchObject({
    text: '✓',
    label: 'Ready',
    fontWeight: 'bold',
    color: '#62ED91',
    textAlign: 'right',
  });
  expect(ready.bounds.x + ready.bounds.width).toBe(player.bounds.x + player.bounds.width);
  expect(ready.bounds.y + ready.bounds.height).toBeLessThan(player.bounds.y);
  await clickInterface(page, 'friendly-ready-button');
  await expect
    .poll(async () => (await interfaceControls(page)).some((c) => c.name === 'friendly-ready-0'))
    .toBe(true);
  await clickInterface(page, 'friendly-ready-button');
  await expect
    .poll(async () => (await interfaceControls(page)).some((c) => c.name === 'friendly-ready-0'))
    .toBe(false);
  expect(
    (await interfaceControls(page))
      .filter((c) => c.name.startsWith('friendly-portrait-'))
      .every((c) => c.metadata?.artworkUploads === 1)
  ).toBe(true);
  expect(
    (await interfaceControls(page)).find((c) => c.name === 'friendly-background')?.metadata
  ).toMatchObject({ blur: 8, artworkUploads: 1 });
  await page.screenshot({ path: info.outputPath('friendly-room-four-portraits.png') });
  await page.setViewportSize({ width: 960, height: 576 });
  await expect(canvasUi(page).getByRole('button', { name: 'Ready', exact: true })).toBeVisible();
  await page.screenshot({ path: info.outputPath('friendly-room-small.png') });
});

test('friendly portrait preparation clips cut corners and blurs inside the mask', async ({
  page,
}) => {
  await page.goto(
    new URL('/screen-preview?embedded=1&screen=friendly', process.env.SKADI_URL).href
  );
  await page.waitForFunction(() => !!window.__skadiUi);
  await expect
    .poll(async () => (await interfaceControls(page)).some((c) => c.name === 'friendly-portrait-0'))
    .toBe(true);
  const result = await page.evaluate(async () => {
    const path = '/web/preparation.ts';
    const { Preparation } = await import(path);
    const worker = await Preparation.create();
    if (!worker) throw new Error('Preparation worker unavailable');
    const source = document.createElement('canvas');
    source.width = 300;
    source.height = 544;
    const c = source.getContext('2d')!;
    c.fillStyle = '#ff0000';
    c.fillRect(0, 0, 150, 544);
    c.fillStyle = '#0000ff';
    c.fillRect(150, 0, 150, 544);
    const portrait = window.__skadiUi
      .controls()
      .find((control) => control.name === 'friendly-portrait-0')!;
    try {
      const { bitmap } = await worker.request(
        'raster',
        source.toDataURL(),
        JSON.stringify({
          width: 300,
          height: 544,
          clipPaths: [(portrait.metadata as any).clipPoints],
          filter: 'blur(8px)',
        })
      );
      c.clearRect(0, 0, 300, 544);
      c.drawImage(bitmap, 0, 0);
      bitmap.close();
      const sample = (x: number, y: number) => Array.from(c.getImageData(x, y, 1, 1).data);
      return {
        corners: [sample(296, 3), sample(3, 540)],
        center: sample(150, 200),
        inside: sample(24, 40),
      };
    } finally {
      worker.dispose();
    }
  });
  expect(result.corners.every((rgba) => rgba[3] === 0)).toBe(true);
  expect(result.inside[3]).toBe(255);
  expect(result.center[0]).toBeGreaterThan(50);
  expect(result.center[2]).toBeGreaterThan(50);
});

test('friendly rooms remain usable in Zen without requesting portraits', async ({ page }) => {
  const portraits: string[] = [];
  page.on('request', (request) => {
    if (
      ['image', 'fetch'].includes(request.resourceType()) &&
      new URL(request.url()).pathname.includes('/assets/characters/')
    )
      portraits.push(request.url());
  });
  await page.addInitScript(() => localStorage.setItem('skadi.zenMode', 'true'));
  await page.goto(
    new URL('/screen-preview?embedded=1&screen=friendly', process.env.SKADI_URL).href
  );
  await expect(canvasUi(page).getByRole('button', { name: 'Ready', exact: true })).toBeVisible();
  await clickInterface(page, 'friendly-ready-button');
  await expect
    .poll(async () => (await interfaceControls(page)).some((c) => c.name === 'friendly-ready-0'))
    .toBe(true);
  expect(portraits).toEqual([]);
});

test('friendly Eidolon slots show robot rank, hide RP, and can be added and removed', async ({
  page,
}, info) => {
  await page.goto(
    new URL('/screen-preview?embedded=1&screen=friendly-bots', process.env.SKADI_URL).href
  );
  await expect(
    canvasUi(page).getByRole('button', { name: 'Remove bot', exact: true })
  ).toBeVisible();
  await expect
    .poll(
      async () =>
        (await interfaceControls(page)).find((c) => c.name === 'friendly-portrait-1')?.source
    )
    .toContain('/charbot.avif');
  const controls = await interfaceControls(page);
  expect(controls.find((c) => c.name === 'friendly-bot-rank-1')?.asset).toBe('practice.svg');
  expect(controls.some((c) => c.name === 'friendly-rating-1' || c.name === 'friendly-rank-1')).toBe(
    false
  );
  expect(controls.find((c) => c.name === 'friendly-ready-1')?.text).toBe('✓');
  await canvasUi(page).getByRole('button', { name: 'Remove bot', exact: true }).click();
  await expect
    .poll(async () => (await interfaceControls(page)).some((c) => c.name === 'friendly-ready-1'))
    .toBe(false);
  await clickInterface(page, 'friendly-add-bot-1');
  await expect(canvasUi(page).getByText('Eidolon 1', { exact: true })).toBeVisible();
  await expect
    .poll(async () => (await interfaceControls(page)).some((c) => c.name === 'friendly-bot-rank-1'))
    .toBe(true);
  await page.screenshot({ path: info.outputPath('friendly-eidolon-slots.png') });
});

test('a friendly room starts with three ready Eidolons, drops after a minute without humans and keeps reward-free history', async ({
  browser,
  request,
}, info) => {
  test.skip(
    !process.env.NJORD_MULTIPLAYER_URL,
    'Run Skadi/tests/friendly-matches.sh with its isolated real-Redis fixture.'
  );
  test.setTimeout(180000);
  const server = process.env.NJORD_MULTIPLAYER_URL!;
  const [person] = await createReturningSkadiAccounts(request, 1);
  const context = await addonContext(browser, { viewport: { width: 1280, height: 768 } });
  let matchId: string | undefined;
  try {
    await context.route(/\/(WebSocketApi|guestSession)\.ts(?:\?|$)/, async (route) => {
      const response = await route.fetch();
      const source = await response.text();
      expect(source).toContain('import.meta.env.VITE_NJORD_URL');
      await route.fulfill({
        response,
        body: source.replaceAll('import.meta.env.VITE_NJORD_URL', JSON.stringify(server)),
      });
    });
    const page = await context.newPage();
    await page.goto(process.env.SKADI_URL!);
    await chooseLogin(page);
    await authUi(page).getByLabel('Email', { exact: true }).fill(person.email);
    await authUi(page).getByLabel('Password', { exact: true }).fill(person.password);
    await authUi(page).getByRole('button', { name: 'Log in', exact: true }).click();
    await expect(
      canvasUi(page).getByRole('button', { name: 'Friendly match', exact: true })
    ).toBeVisible();
    const account = await rpc<OnlineAccount>(request, page, 'Frey', 'GetOnlineAccount');
    const profile = await rpc<GamingProfile>(request, page, 'Mimir', 'GetGamingProfile');
    await canvasUi(page).getByRole('button', { name: 'Friendly match', exact: true }).click();
    await expect
      .poll(async () => (await roomState(page)).room?.players.filter(Boolean).length)
      .toBe(1);
    await clickInterface(page, 'friendly-add-bot-1');
    await expect.poll(async () => (await roomState(page)).room?.players[1]?.ready).toBe(true);
    const original = (await roomState(page)).room!.players[1]!;
    await clickInterface(page, 'friendly-remove-bot-1');
    await expect.poll(async () => (await roomState(page)).room?.players[1]).toBeNull();
    for (const slot of [1, 2, 3]) {
      await clickInterface(page, `friendly-add-bot-${slot}`);
      await expect.poll(async () => (await roomState(page)).room?.players[slot]?.ready).toBe(true);
    }
    const room = (await roomState(page)).room!;
    expect(room.status).toBe('waiting');
    expect(room.players[0]?.ready).toBe(false);
    expect(room.players[1]!.botKey).not.toBe(original.botKey);
    expect(
      room.players
        .slice(1)
        .map((player) => [player?.name, player?.characterId, player?.bot, player?.ready])
    ).toEqual([1, 2, 3].map((id) => [`Eidolon ${id}`, 'charbot', true, true]));
    await expect
      .poll(
        async () =>
          (await interfaceControls(page)).filter((c) => c.name.startsWith('friendly-portrait-'))
            .length
      )
      .toBe(4);
    await page.screenshot({ path: info.outputPath('friendly-three-eidolons.png') });
    await canvasUi(page).getByRole('button', { name: 'Ready', exact: true }).click();
    await expect.poll(async () => (await roomState(page)).room?.players[0]?.ready).toBe(true);
    expect((await roomState(page)).room?.status).toBe('waiting');
    expect((await roomState(page)).matchId).toBeUndefined();
    await canvasUi(page).getByRole('button', { name: 'Start match', exact: true }).click();
    await expect.poll(async () => (await roomState(page)).players.length).toBe(4);
    matchId = (await roomState(page)).matchId;
    await canvasUi(page).getByRole('button', { name: 'Ready to play', exact: true }).click();
    await expect
      .poll(async () => (await roomState(page)).handLength, { timeout: 20000 })
      .toBeGreaterThanOrEqual(13);
    expect((await roomState(page)).bots).toEqual(expect.arrayContaining([-1, -2, -3]));
    const own = (await roomState(page)).playerId!;
    const abandoned = matchId;
    const status = async () => {
      const response = await request.post(`${server}/matchStatus`, {
        data: { matchId: abandoned, player: own },
      });
      await expect(response).toBeOK();
      return response.json();
    };
    expect(await status()).toMatchObject({ active: true, saved: true, playerGame: abandoned });
    const disconnectedAt = Date.now();
    const disconnected = await request.post(`${server}/disconnect`, { data: { player: own } });
    await expect(disconnected).toBeOK();
    expect(await disconnected.json()).toEqual({ disconnected: 1 });
    await expect.poll(async () => (await roomState(page)).connected).toBe(false);
    await expect
      .poll(status, { timeout: 75000, intervals: [250, 500, 1000] })
      .toEqual({ active: false, saved: false, playerGame: null });
    expect(Date.now() - disconnectedAt).toBeGreaterThanOrEqual(59000);
    await page.evaluate(() => {
      window.dispatchEvent(new Event('blur'));
      window.dispatchEvent(new Event('focus'));
    });
    await expect.poll(async () => (await roomState(page)).matchId).toBeUndefined();
    await expect(
      canvasUi(page).getByRole('button', { name: 'Friendly match', exact: true })
    ).toBeVisible();
    matchId = undefined;
    const droppedProfile = await rpc<GamingProfile>(request, page, 'Mimir', 'GetGamingProfile');
    expect(
      (droppedProfile.placements ?? []).some((placement) => placement.matchId === abandoned)
    ).toBe(false);
    const completion = await request.post(`${server}/completeFriendly`, {
      data: { players: [own, -1, -2, -3] },
      timeout: 90000,
    });
    await expect(completion).toBeOK();
    const completed = await completion.json();
    expect(completed.ratingChanges).toEqual([]);
    expect((await rpc<OnlineAccount>(request, page, 'Frey', 'GetOnlineAccount')).coins).toBe(
      account.coins
    );
    const after = await rpc<GamingProfile>(request, page, 'Mimir', 'GetGamingProfile');
    expect(after.matches).toBe(profile.matches);
    expect(after.rating).toEqual(profile.rating);
    expect(after.placements).toContainEqual(
      expect.objectContaining({ matchId: completed.matchId, friendly: true })
    );
  } finally {
    if (matchId) await request.post(`${server}/close`, { data: { matchId } });
    await context.close();
  }
});

test('friendly join links enforce four seats, share ready flags, reconnect and start a human game; history gives no rewards', async ({
  browser,
  request,
}, info) => {
  test.skip(
    !process.env.NJORD_MULTIPLAYER_URL,
    'Run with Skadi/tests/friendly-matches.sh and its isolated real-Redis fixture.'
  );
  test.setTimeout(180_000);
  const server = process.env.NJORD_MULTIPLAYER_URL!;
  const people = await createReturningSkadiAccounts(request, 4);
  const contexts = await Promise.all(
    Array.from({ length: 5 }, () =>
      addonContext(browser, { viewport: { width: 960, height: 576 } })
    )
  );
  let matchId: string | undefined;
  const pages: Page[] = [];
  try {
    for (const context of contexts) {
      // Only the test transport endpoint changes; account, room, native UI and gameplay paths are real.
      await context.route(/\/(WebSocketApi|guestSession)\.ts(?:\?|$)/, async (route) => {
        const response = await route.fetch();
        const source = await response.text();
        expect(source).toContain('import.meta.env.VITE_NJORD_URL');
        await route.fulfill({
          response,
          body: source.replaceAll('import.meta.env.VITE_NJORD_URL', JSON.stringify(server)),
        });
      });
      await context.addInitScript(() => {
        Object.defineProperty(navigator, 'clipboard', {
          configurable: true,
          value: {
            writeText: async (value: string) => {
              (window as any).__friendlyCopiedLink = value;
            },
          },
        });
      });
    }
    const baseline: Array<{ account: OnlineAccount; profile: GamingProfile }> = [];
    let joins = 0;
    for (let index = 0; index < 4; index++) {
      const page = await contexts[index].newPage();
      pages.push(page);
      if (index === 0)
        page.on('websocket', (socket) =>
          socket.on('framesent', ({ payload }) => {
            if (String(payload).includes('joinFriendlyRoom')) joins++;
          })
        );
      await page.goto(process.env.SKADI_URL!);
      await chooseLogin(page);
      await authUi(page).getByLabel('Email', { exact: true }).fill(people[index].email);
      await authUi(page).getByLabel('Password', { exact: true }).fill(people[index].password);
      await authUi(page).getByRole('button', { name: 'Log in', exact: true }).click();
      await expect(
        canvasUi(page).getByRole('button', { name: 'Friendly match', exact: true })
      ).toBeVisible();
      if (index % 2)
        await rpc(request, page, 'Frey', 'SelectOnlineCharacter', { characterId: 'female2' });
      baseline.push({
        account: await rpc(request, page, 'Frey', 'GetOnlineAccount'),
        profile: await rpc(request, page, 'Mimir', 'GetGamingProfile'),
      });
    }
    const first = pages[0];
    await first.bringToFront();
    await canvasUi(first).getByRole('button', { name: 'Friendly match', exact: true }).click();
    await expect
      .poll(
        async () => {
          const state = await roomState(first);
          return {
            count: state.room?.players.filter(Boolean).length,
            failure: state.failure,
            pending: state.pending,
            connected: state.connected,
          };
        },
        { timeout: 15000 }
      )
      .toEqual({ count: 1, failure: undefined, pending: false, connected: true });
    await canvasUi(first).getByRole('button', { name: 'Copy join link', exact: true }).click();
    await expect(
      canvasUi(first).getByRole('button', { name: 'Join link copied', exact: true })
    ).toBeVisible();
    const link = await first.evaluate(() => (window as any).__friendlyCopiedLink as string);
    expect(new URL(link).searchParams.get('friendly')).toMatch(/^[a-f0-9-]{36}$/);
    const guest = await contexts[4].newPage();
    await guest.goto(link);
    await chooseLogin(guest, 'guest');
    await expect
      .poll(async () => (await roomState(guest)).room?.players.filter(Boolean).length)
      .toBe(2);
    const guestId = (await roomState(guest)).playerId!;
    expect(guestId).toBeLessThan(-1_000_000);
    const guestBotButtons = canvasUi(guest).getByRole('button', { name: 'Add bot', exact: true });
    await expect(guestBotButtons).toHaveCount(2);
    for (const index of [0, 1]) await expect(guestBotButtons.nth(index)).toBeDisabled();
    await expect(
      canvasUi(guest).getByRole('button', { name: 'Start match', exact: true })
    ).toBeHidden();
    await canvasUi(guest).getByRole('button', { name: 'Ready', exact: true }).click();
    await expect.poll(async () => (await roomState(first)).room?.players[1]?.ready).toBe(true);
    await canvasUi(guest).getByRole('button', { name: 'Back', exact: true }).click();
    await expect
      .poll(async () => (await roomState(first)).room?.players.filter(Boolean).length)
      .toBe(1);
    for (const page of pages.slice(1)) await page.goto(link);
    for (const page of pages)
      await expect
        .poll(async () => (await roomState(page)).room?.players.filter(Boolean).length)
        .toBe(4);
    const room = (await roomState(first)).room!;
    for (const [index, page] of pages.entries()) {
      const own = (await roomState(page)).playerId;
      expect(room.players.find((player) => player?.id === own)?.characterId).toBe(
        index % 2 ? 'female2' : 'female1'
      );
    }
    // Selecting a teammate must neither leave the room nor change its ownership/readiness.
    await first.bringToFront();
    await canvasUi(first).getByRole('button', { name: 'Ready', exact: true }).click();
    await expect.poll(async () => (await roomState(first)).room?.players[0]?.ready).toBe(true);
    await canvasUi(first).getByRole('button', { name: 'My team', exact: true }).click();
    const team = canvasUi(first).getByRole('dialog', { name: 'Your team', exact: true });
    await team.getByRole('button', { name: 'Play as Midori Hayase', exact: true }).click();
    await expect
      .poll(async () => (await roomState(pages[1])).room?.players[0]?.characterId)
      .toBe('female2');
    const refreshedJoins = joins;
    expect(refreshedJoins).toBeGreaterThan(0);
    await first.goBack();
    await expect(team).toHaveCount(0);
    await expect(
      canvasUi(first).getByRole('button', { name: 'My team', exact: true })
    ).toBeVisible();
    expect((await roomState(first)).room).toMatchObject({
      id: room.id,
      ownerId: room.ownerId,
    });
    const returned = (await roomState(first)).room!;
    expect(returned.players.map((player) => player!.id)).toEqual(
      room.players.map((player) => player!.id)
    );
    expect(returned.players[0]?.ready).toBe(true);
    await first.goForward();
    await expect(team).toBeVisible();
    await team.getByRole('button', { name: 'Back', exact: true }).click();
    await expect(canvasUi(first).getByRole('button', { name: 'Ready', exact: true })).toBeVisible();
    await canvasUi(first).getByRole('button', { name: 'Ready', exact: true }).click();
    await expect.poll(async () => (await roomState(first)).room?.players[0]?.ready).toBe(false);

    await guest.bringToFront();
    await guest.goto(link);
    await expect
      .poll(
        async () => {
          const state = await roomState(guest);
          return { playerId: state.playerId, connected: state.connected };
        },
        { timeout: 30_000 }
      )
      .toEqual({ playerId: guestId, connected: true });
    await expect.poll(async () => (await roomState(guest)).failure).toBe('full');
    await expect(canvasUi(guest).getByText('Room is full', { exact: true })).toBeVisible();
    expect((await roomState(guest)).room).toBeUndefined();
    expect((await roomState(guest)).matchId).toBeUndefined();
    expect((await roomState(first)).room?.players.filter(Boolean)).toHaveLength(4);
    expect(joins).toBe(refreshedJoins);
    await first.bringToFront();
    await canvasUi(first).getByRole('button', { name: 'Ready', exact: true }).click();
    await expect.poll(async () => (await roomState(pages[1])).room?.players[0]?.ready).toBe(true);
    await canvasUi(first).getByRole('button', { name: 'Ready', exact: true }).click();
    await expect.poll(async () => (await roomState(pages[1])).room?.players[0]?.ready).toBe(false);
    await pages[1].reload();
    await expect
      .poll(
        async () => {
          const state = await roomState(pages[1]);
          return { count: state.room?.players.filter(Boolean).length, failure: state.failure };
        },
        { timeout: 15000 }
      )
      .toEqual({ count: 4, failure: undefined });
    for (const page of pages.slice(0, 3)) {
      await page.bringToFront();
      await canvasUi(page).getByRole('button', { name: 'Ready', exact: true }).click();
    }
    await expect
      .poll(
        async () => (await roomState(first)).room?.players.filter((player) => player?.ready).length
      )
      .toBe(3);
    expect((await roomState(first)).matchId).toBeUndefined();
    await pages[3].bringToFront();
    await pages[3].screenshot({ path: info.outputPath('friendly-room-ready.png') });
    await canvasUi(pages[3]).getByRole('button', { name: 'Ready', exact: true }).click();
    await expect
      .poll(async () => (await roomState(first)).room?.players.every((player) => player?.ready))
      .toBe(true);
    expect((await roomState(first)).room?.status).toBe('waiting');
    expect((await roomState(first)).matchId).toBeUndefined();
    await canvasUi(pages[3]).getByRole('button', { name: 'My team', exact: true }).click();
    const waitingTeam = canvasUi(pages[3]).getByRole('dialog', { name: 'Your team', exact: true });
    await expect(waitingTeam).toBeVisible();
    await first.bringToFront();
    await canvasUi(first).getByRole('button', { name: 'Start match', exact: true }).click();
    for (const page of pages)
      await expect.poll(async () => (await roomState(page)).players.length).toBe(4);
    await expect(waitingTeam).toHaveCount(0);
    await expect(pages[3].locator('.gameTable canvas')).toBeVisible();
    matchId = (await roomState(first)).matchId;
    expect(matchId).toBeTruthy();
    for (const page of pages) expect((await roomState(page)).matchId).toBe(matchId);
    const ids = await Promise.all(pages.map(async (page) => (await roomState(page)).playerId!));
    expect(new Set((await roomState(first)).players)).toEqual(new Set(ids));
    await request.post(`${server}/close`, { data: { matchId } });
    matchId = undefined;
    // The existing fixture driver completes the real engine quickly through the production friendly-history RPC.
    const completion = await request.post(`${server}/completeFriendly`, {
      data: { players: ids },
      timeout: 90_000,
    });
    await expect(completion).toBeOK();
    const completed = await completion.json();
    expect(completed.ratingChanges).toEqual([]);
    for (const [index, page] of pages.entries()) {
      const account = await rpc<OnlineAccount>(request, page, 'Frey', 'GetOnlineAccount');
      const profile = await rpc<GamingProfile>(request, page, 'Mimir', 'GetGamingProfile');
      expect(account.coins).toBe(baseline[index].account.coins);
      expect(profile.rating).toEqual(baseline[index].profile.rating);
      expect(profile.matches).toBe(baseline[index].profile.matches);
      expect(profile.placements).toContainEqual(
        expect.objectContaining({ matchId: completed.matchId, friendly: true })
      );
    }
  } finally {
    if (matchId) await request.post(`${server}/close`, { data: { matchId } });
    await Promise.all(contexts.map((context) => context.close()));
  }
});

test('completed AI practice appears in history and opens its replay without changing ranked progress or coins', async ({
  page,
  request,
}) => {
  test.setTimeout(180_000);
  const server = process.env.NJORD_MULTIPLAYER_URL;
  test.skip(!server, 'Requires the real Redis fixture');
  const [person] = await createReturningSkadiAccounts(request, 1);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(process.env.SKADI_URL!);
  await chooseLogin(page);
  await authUi(page).getByLabel('Email', { exact: true }).fill(person.email);
  await authUi(page).getByLabel('Password', { exact: true }).fill(person.password);
  await authUi(page).getByRole('button', { name: 'Log in', exact: true }).click();
  const ui = canvasUi(page);
  await expect(ui.getByRole('button', { name: 'Friendly match', exact: true })).toBeVisible();
  const baseline = await rpc<GamingProfile>(request, page, 'Mimir', 'GetGamingProfile');
  const account = await rpc<OnlineAccount>(request, page, 'Frey', 'GetOnlineAccount');
  const response = await request.post(server + '/completePractice', {
    data: { player: person.id },
    timeout: 120_000,
  });
  await expect(response).toBeOK();
  const completed = await response.json();
  expect(completed.ratingChanges).toEqual([]);
  const profile = await rpc<GamingProfile>(request, page, 'Mimir', 'GetGamingProfile');
  expect(profile.placements).toContainEqual(
    expect.objectContaining({ matchId: completed.matchId, practice: true })
  );
  expect(profile.placements.find((p) => p.matchId === completed.matchId)?.friendly).not.toBe(true);
  const ranked = ({ placements: _placements, ...rest }: GamingProfile) => rest;
  expect(ranked(profile)).toEqual(ranked(baseline));
  expect((await rpc<OnlineAccount>(request, page, 'Frey', 'GetOnlineAccount')).coins).toBe(
    account.coins
  );
  await clickInterface(page, 'player-nickname');
  await expect(ui.getByRole('img', { name: /Placements, oldest to newest/ })).toHaveCount(0);
  await ui.getByRole('tab', { name: 'Game history', exact: true }).click();
  await expect(ui.getByText('AI practice')).toBeVisible();
  await ui.getByRole('button', { name: 'Open replay', exact: true }).click();
  await expect(page).toHaveURL(new RegExp('/replay/' + completed.matchId + '$'));
  await expect(ui.getByRole('button', { name: 'Next turn', exact: true })).toBeEnabled({
    timeout: 30_000,
  });
});
