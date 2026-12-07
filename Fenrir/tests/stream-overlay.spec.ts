import { expect, test, type Page } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { createTestAccounts } from './utils/accounts';
import { withScreenshotsOnTestFail } from './utils/screenshots';

withScreenshotsOnTestFail();

test('a tournament table can be observed and streamed before its first round', async ({
  page,
  browser,
  request,
}) => {
  test.setTimeout(180_000);
  const [admin, observer, ...players] = await createTestAccounts(request, 10);
  const mimir = `${process.env.MIMIR_URL}/v2/common.Mimir`;
  const frey = `${process.env.FREY_URL}/v2/common.Frey`;
  const forseti = process.env.FORSETI_URL!;
  const sigrun = process.env.SIGRUN_URL!.replace(/\/$/, '');

  async function authorize(account: typeof admin) {
    const response = await request.post(`${frey}/Authorize`, { data: account });
    await expect(response).toBeOK();
    const { personId, authToken } = await response.json();
    return { 'X-Current-Person-Id': String(personId), 'X-Auth-Token': authToken };
  }
  const adminHeaders = await authorize(admin);
  const observerHeaders = await authorize(observer);
  async function rpc(method: string, data: object, headers: Record<string, string> = adminHeaders) {
    const response = await request.post(`${mimir}/${method}`, { headers, data });
    await expect(response).toBeOK();
    return response.json();
  }
  async function login(target: Page, account: typeof admin) {
    await target.goto(forseti);
    await target.getByTestId('forseti-login-email').fill(account.email);
    await target.getByTestId('forseti-login-password').fill(account.password);
    await target.getByTestId('forseti-login-submit').click();
    await expect(target.getByTestId('forseti-owned-events-page')).toBeVisible();
  }

  const presets = await rpc('GetRulesets', {});
  const title = `TEST STREAM ${randomUUID()}`;
  const { eventId } = await rpc('CreateEvent', {
    requestId: randomUUID(),
    type: 'EVENT_TYPE_TOURNAMENT',
    title,
    timezone: 'UTC',
    duration: 75,
    rulesetConfig: presets.rulesets[presets.rulesetIds.indexOf('ema')],
  });
  for (const player of players) await rpc('RegisterPlayer', { eventId, playerId: player.id });
  const admins = await request.post(`${frey}/GetEventAdmins`, {
    headers: adminHeaders,
    data: { eventId },
  });
  await expect(admins).toBeOK();
  expect((await admins.json()).admins).toContainEqual(
    expect.objectContaining({ personId: admin.id })
  );

  await login(page, admin);
  await page.goto(`${forseti}/ownedEvents/privileges/${eventId}`);
  await expect(page.getByTestId('forseti-privileges-add-observer')).toBeVisible({
    timeout: 15_000,
  });
  await page.getByTestId('forseti-privileges-add-observer').fill(String(observer.id));
  await page.getByRole('option').filter({ hasText: observer.title }).click();
  await expect(page.getByText(observer.title, { exact: true })).toBeVisible();

  await rpc('MakeShuffledSeating', {
    eventId,
    groupsCount: 1,
    seed: 12345,
    windShuffleMode: 'WIND_SHUFFLE_MODE_BALANCED',
  });
  const { tables } = await rpc('GetObservedTables', { eventId }, observerHeaders);
  expect(tables).toHaveLength(2);
  expect(tables.every((table: { planned: boolean }) => table.planned)).toBe(true);
  expect(
    tables
      .flatMap((table: { players: { id: number }[] }) => table.players.map(({ id }) => id))
      .sort()
  ).toEqual(players.map(({ id }) => id).sort());
  const [first, second] = tables;
  for (const [method, data] of [
    ['GetObservedTable', { eventId: eventId + 1, sessionHash: first.sessionHash }],
    ['ResetSeating', { eventId }],
    [
      'StartGame',
      { eventId, players: players.slice(0, 4).map(({ id }) => id), requestId: randomUUID() },
    ],
  ] as const) {
    await expect(
      await request.post(`${mimir}/${method}`, { headers: observerHeaders, data })
    ).not.toBeOK();
  }
  const playerHeaders = await authorize(players[0]);
  await expect(
    await request.post(`${mimir}/GetStreamControl`, { headers: playerHeaders, data: { eventId } })
  ).not.toBeOK();
  const observerControl = await rpc('GetStreamControl', { eventId }, observerHeaders);
  const observerBroadcast = await rpc(
    'UpdateStreamControl',
    {
      eventId,
      sessionHash: second.sessionHash,
      settings: observerControl.settings,
      expectedRevision: observerControl.revision,
    },
    observerHeaders
  );
  for (const doraTiles of [
    [15, 15, 15, 15, 15],
    [1, 2, 3, 4, 5, 6],
  ]) {
    const invalidDora = await request.post(`${mimir}/UpdateStreamControl`, {
      headers: observerHeaders,
      data: {
        eventId,
        sessionHash: second.sessionHash,
        settings: { ...observerBroadcast.settings, doraTiles },
        expectedRevision: observerBroadcast.revision,
        roundId: observerBroadcast.roundId,
      },
    });
    expect(invalidDora.status()).toBe(400);
  }
  expect(
    (await rpc('GetStreamSnapshot', { eventId, readKey: observerBroadcast.readKey }, {})).view.table
      .sessionHash
  ).toBe(second.sessionHash);

  const observerContext = await browser.newContext({ ignoreHTTPSErrors: true });
  const overlayContext = await browser.newContext({ ignoreHTTPSErrors: true });
  try {
    await overlayContext.addCookies([{ name: 'lng', value: 'en', url: sigrun }]);
    const observerPage = await observerContext.newPage();
    await login(observerPage, observer);
    await observerPage.goto(`${forseti}/observedEvents`);
    await observerPage.getByRole('link', { name: title }).click();
    await observerPage.getByRole('link', { name: /^Table 1/ }).click();
    await expect(observerPage.getByText('No rounds yet')).toBeVisible();

    const observerPanel = await observerContext.newPage();
    await observerPanel.goto(`${sigrun}/event/${eventId}/info`);
    await observerPanel.getByTestId('sigrun-menu-sidebar-broadcast').click();
    await expect(observerPanel.getByTestId('stream-obs-url')).toHaveValue(
      `${sigrun}/event/${eventId}/broadcast#${observerBroadcast.readKey}`
    );
    await observerPanel.close();

    const overlay = await overlayContext.newPage();
    await overlay.goto(`${sigrun}/event/${eventId}/info`);
    await expect(overlay.getByTestId('sigrun-menu-sidebar-event-info')).toBeVisible();
    await expect(overlay.getByTestId('sigrun-menu-sidebar-broadcast')).toHaveCount(0);
    await overlay.goto(`${sigrun}/event/${eventId}/broadcast`);
    await expect(overlay.locator('.stream-overlay-players')).toHaveCount(0);
    await overlay.goto('about:blank');
    await page.goto(`${sigrun}/event/${eventId}/info`);
    await page.getByTestId('sigrun-menu-sidebar-broadcast').click();
    await expect(page).toHaveURL(`${sigrun}/event/${eventId}/broadcast/control`);
    await expect(page.getByTestId('stream-save')).toHaveCount(0);
    async function selectTable(number: number) {
      await page.getByTestId('stream-table-select').click();
      await page.getByRole('option', { name: new RegExp(`^Table ${number} ·`) }).click();
      await expect
        .poll(async () => (await rpc('GetStreamControl', { eventId })).sessionHash)
        .toBe(number === 1 ? first.sessionHash : second.sessionHash);
    }
    await selectTable(1);
    const url = await page.getByTestId('stream-obs-url').inputValue();
    expect(new URL(url).pathname).toBe(`/event/${eventId}/broadcast`);
    expect(new URL(url).hash).not.toBe(`#${observerBroadcast.readKey}`);
    await page.getByRole('button', { name: 'Copy URL' }).click();
    await expect(page.getByRole('button', { name: 'Copied' })).toBeVisible();
    await overlay.goto(url);
    await expect(overlay.locator('.stream-overlay-players')).toContainText(first.players[0].title);
    const overlayStage = overlay.locator('main.stream-overlay');
    const roundLabel = overlayStage.locator('.stream-overlay-round');
    const honbaIcon = overlay.getByRole('img', { name: 'Honba', exact: true });
    const riichiIcon = overlay.getByRole('img', { name: 'Riichi', exact: true });
    const counters = overlayStage.locator('.stream-overlay-status .stream-overlay-counter');
    const honbaCounter = counters.filter({ has: honbaIcon });
    const riichiCounter = counters.filter({ has: riichiIcon });
    await expect(roundLabel).toHaveText('東1');
    await expect(honbaIcon).toBeVisible();
    await expect(riichiIcon).toBeVisible();
    await expect(honbaCounter).toHaveText('0');
    await expect(riichiCounter).toHaveText('0');
    const overlayPlayers = overlayStage.locator('.stream-overlay-player');
    const placement = () =>
      overlayPlayers.evaluateAll((players) =>
        players.map((player) => {
          const box = player.getBoundingClientRect();
          const row =
            box.bottom > innerHeight * 0.75
              ? 'bottom'
              : box.top < innerHeight * 0.25
                ? 'top'
                : 'middle';
          const side = box.left < innerWidth / 2 ? 'left' : 'right';
          return `${row}-${side}`;
        })
      );
    await expect.poll(placement).toEqual(['bottom-right', 'top-right', 'top-left', 'bottom-left']);

    const playerLabels = page.locator('.stream-player-grid').getByRole('checkbox');
    const playerOrder = (order: number[]) =>
      order.map((index) => `Riichi · ${first.players[index].title}`);
    const labels = () =>
      playerLabels.evaluateAll((inputs) =>
        inputs.map((input) => (input as HTMLInputElement).labels?.[0]?.textContent?.trim())
      );
    const rotateSeats = page.getByRole('button', { name: 'Rotate seats counterclockwise' });
    await expect.poll(labels).toEqual(playerOrder([2, 1, 3, 0]));
    await rotateSeats.click();
    await expect.poll(labels).toEqual(playerOrder([1, 0, 2, 3]));
    await expect(overlayPlayers.nth(1)).toContainText(first.players[0].title);
    await expect(overlayPlayers.nth(2)).toContainText(first.players[1].title);

    const cameraLayout = page.getByRole('combobox', { name: 'Camera layout' });
    await expect(cameraLayout).toHaveValue('4 cameras');
    await expect(page.getByRole('combobox', { name: 'Rotation', exact: true })).toHaveCount(0);
    await cameraLayout.click();
    await page.getByRole('option', { name: '2 cameras' }).click();
    await expect
      .poll(placement)
      .toEqual(['bottom-right', 'middle-left', 'middle-right', 'bottom-left']);
    await expect(page.getByTestId('stream-obs-url')).toHaveValue(url);
    expect((await rpc('GetStreamControl', { eventId })).settings.twoCameraLayout).toBe(true);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(cameraLayout).toHaveValue('2 cameras', { timeout: 15_000 });

    await expect.poll(labels).toEqual(playerOrder([0, 1, 2, 3]));
    await rotateSeats.click();
    await expect.poll(labels).toEqual(playerOrder([3, 0, 1, 2]));
    await expect(overlayPlayers.nth(1)).toContainText(first.players[3].title);
    await expect(overlayPlayers.nth(2)).toContainText(first.players[0].title);

    const ownBroadcast = await rpc('GetStreamControl', { eventId }, observerHeaders);
    expect(ownBroadcast.sessionHash).toBe(second.sessionHash);
    expect(ownBroadcast.readKey).toBe(observerBroadcast.readKey);

    const palette = page.getByRole('group', { name: 'Add dora tile' });
    await expect(palette.getByRole('button')).toHaveCount(34);
    await expect(palette.getByRole('button', { name: /^0[mps]$/ })).toHaveCount(0);
    const sixPin = palette.getByRole('button', { name: '6p', exact: true });
    const fourPin = palette.getByRole('button', { name: '4p', exact: true });
    const tileImage = sixPin.locator('img');
    const selectedTiles = page.locator('.stream-dora-selected');
    await expect(page.getByTestId('stream-dora-back')).toHaveCount(0);
    await expect(selectedTiles).not.toBeVisible();
    await expect(tileImage).toBeVisible();
    await expect
      .poll(() => tileImage.evaluate((image: HTMLImageElement) => image.naturalWidth), {
        timeout: 10_000,
      })
      .toBeGreaterThan(0);
    expect(
      await tileImage.evaluate((image: HTMLImageElement) => new URL(image.currentSrc).origin)
    ).toBe(new URL(page.url()).origin);
    const updateUrl = '**/UpdateStreamControl';
    const writeGate = Promise.withResolvers<void>();
    let writes = 0;
    await page.route(updateUrl, async (route) => {
      if (route.request().method() === 'POST') {
        writes++;
        await writeGate.promise;
      }
      await route.continue();
    });
    try {
      await sixPin.click();
      await expect.poll(() => writes).toBe(1);
      await sixPin.click();
      await fourPin.click();
      expect(writes).toBe(1);
    } finally {
      writeGate.resolve();
    }
    await expect
      .poll(async () => (await rpc('GetStreamControl', { eventId })).settings.doraTiles)
      .toEqual([15, 15, 13]);
    await page.unroute(updateUrl);
    await expect(selectedTiles).toHaveCSS('border-top-style', 'solid');
    const selectedDora = selectedTiles.getByRole('button', { name: 'Remove tile: 6p' });
    const selectedFourPin = selectedTiles.getByRole('button', { name: 'Remove tile: 4p' });
    await expect(selectedDora).toHaveCount(2);
    await expect(selectedFourPin).toBeVisible();
    await sixPin.click();
    await sixPin.click();
    await expect(selectedDora).toHaveCount(4);
    await expect(palette.getByRole('button', { disabled: true })).toHaveCount(34);
    await selectedDora.first().click();
    await expect(sixPin).toBeEnabled();
    await expect(fourPin).toBeEnabled();
    for (let remaining = 3; remaining > 0; remaining--) {
      await selectedDora.first().click();
    }
    await expect(selectedDora).toHaveCount(0);
    await selectedFourPin.click();
    await expect(selectedTiles).not.toBeVisible();
    await sixPin.click();
    await page.getByRole('checkbox', { name: `Riichi · ${first.players[0].title}` }).check();
    const overlayTiles = overlay.locator('.stream-overlay-dora');
    const overlayDora = overlayTiles.getByRole('img', { name: '6p', exact: true });
    const riichiSeat = overlay.locator('.stream-overlay-player[data-riichi="true"]');
    await expect(overlayDora).toBeVisible({ timeout: 10_000 });
    await expect(overlayTiles).toHaveText('');
    const riichiBox = (await riichiCounter.boundingBox())!;
    const doraBox = (await overlayDora.boundingBox())!;
    expect(doraBox.x).toBeGreaterThan(riichiBox.x + riichiBox.width);
    expect(doraBox.y).toBeLessThan(riichiBox.y + riichiBox.height);
    expect(doraBox.y + doraBox.height).toBeGreaterThan(riichiBox.y);
    await expect
      .poll(() => overlayDora.evaluate((image: HTMLImageElement) => image.naturalWidth), {
        timeout: 10_000,
      })
      .toBeGreaterThan(0);
    expect(
      await overlayDora.evaluate((image: HTMLImageElement) => new URL(image.currentSrc).origin)
    ).toBe(new URL(overlay.url()).origin);
    await expect(riichiSeat).toContainText(first.players[0].title);
    await expect(riichiCounter).toHaveText('1');
    const riichiStick = riichiSeat.getByRole('img', { name: 'Riichi' });
    await expect(riichiStick).toBeVisible();
    const stickSide = () =>
      riichiSeat.evaluate((seat) => {
        const stick = seat.querySelector('img')!.getBoundingClientRect();
        const name = seat.querySelector('.stream-overlay-name')!.getBoundingClientRect();
        if (stick.bottom <= name.top) return 'above';
        if (stick.top >= name.bottom) return 'below';
        return 'overlapping';
      });
    await expect.poll(stickSide).toBe('above');
    await cameraLayout.click();
    await page.getByRole('option', { name: '4 cameras' }).click();
    await expect.poll(stickSide).toBe('below');

    const showIndicators = page.getByRole('checkbox', { name: 'Show dora indicators' });
    await showIndicators.uncheck();
    const doraLabel = overlayTiles.getByText('Dora', { exact: true });
    await expect(doraLabel).toBeVisible();
    await expect(doraLabel).toHaveCSS('writing-mode', 'vertical-rl');
    await expect(overlayDora).toBeVisible();
    await showIndicators.check();
    await expect(doraLabel).toHaveCount(0);
    await expect(overlayDora).toBeVisible();
    await fourPin.click();
    await expect(selectedFourPin).toBeVisible();
    await expect(overlayTiles.getByRole('img', { name: '4p', exact: true })).toBeVisible();

    await rpc('StartTimer', { eventId });
    const before = await rpc('GetSessionOverview', { sessionHash: first.sessionHash });
    const round = {
      sessionHash: first.sessionHash,
      roundToken: before.nextRoundToken,
      roundData: { draw: { roundIndex: 1, honba: 0, tempai: [first.players[0].id] } },
    };
    await expect(
      await request.post(`${mimir}/AddRound`, { headers: observerHeaders, data: round })
    ).not.toBeOK();
    await rpc('AddRound', round);
    const roundResult = overlay.locator('.stream-overlay-result');
    await expect(roundResult).toContainText('Exhaustive draw');
    await expect(overlayTiles).toHaveCount(0);
    await expect(selectedTiles).not.toBeVisible();
    await expect(riichiSeat).toHaveCount(0);
    await expect(honbaCounter).toHaveText('1');
    await expect(riichiCounter).toHaveText('0');
    await expect(observerPage.getByText('No rounds yet')).toHaveCount(0);

    await expect(roundResult).toHaveCount(0, { timeout: 15_000 });
    const expired = await rpc(
      'GetStreamSnapshot',
      {
        eventId,
        readKey: new URL(url).hash.slice(1),
      },
      {}
    );
    expect(expired.resultRemainingMs).toBe(0);
    await overlay.reload({ waitUntil: 'domcontentloaded' });
    await expect(overlayPlayers.first()).toBeVisible();
    await expect(roundResult).toHaveCount(0);
    const forceResult = page.getByRole('checkbox', { name: 'Keep last round result visible' });
    await forceResult.check();
    await expect(roundResult).toBeVisible();
    const playerId = first.players[0].id;
    const after = expired.lastRound.scores.find(
      (item: { playerId: number }) => item.playerId === playerId
    ).score;
    const delta = expired.lastRound.scoresDelta.find(
      (item: { playerId: number }) => item.playerId === playerId
    ).score;
    const points = (score: number) => (score / 1000).toFixed(1);
    await expect(roundResult.locator(`[data-player-id="${playerId}"] td`)).toHaveText([
      points(after - delta),
      `${delta > 0 ? '+' : ''}${points(delta)}`,
      points(after),
    ]);
    await forceResult.uncheck();
    await expect(roundResult).toHaveCount(0);

    await selectTable(2);
    await expect(overlay.locator('.stream-overlay-players')).toContainText(second.players[0].title);

    await page.goto(`${forseti}/ownedEvents/privileges/${eventId}`);
    await page.getByRole('button', { name: 'Remove observer' }).click();
    await expect(page.getByText(observer.title, { exact: true })).toHaveCount(0);
    await expect(
      await request.post(`${mimir}/GetObservedTables`, {
        headers: observerHeaders,
        data: { eventId },
      })
    ).not.toBeOK();
    await expect(
      await request.post(`${mimir}/GetStreamSnapshot`, {
        data: { eventId, readKey: observerBroadcast.readKey },
      })
    ).not.toBeOK();
  } finally {
    await observerContext.close();
    await overlayContext.close();
  }
});
