import { test, expect, devices } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { createTestAccounts } from './utils/accounts';
import { withScreenshotsOnTestFail } from './utils/screenshots';

withScreenshotsOnTestFail();
test.use({
  viewport: { width: 393, height: 852 },
  userAgent: devices['iPhone 13'].userAgent,
  isMobile: true,
  hasTouch: true,
  locale: 'ru',
});

// Case: ../testcases/ui-007-tyr-yaku-safe-areas.md
for (const { outcome, winnerCount, aggregated } of [
  { outcome: 'tsumo', winnerCount: 1, aggregated: true },
  { outcome: 'ron', winnerCount: 1, aggregated: false },
  { outcome: 'ron', winnerCount: 2, aggregated: true },
  { outcome: 'ron', winnerCount: 3, aggregated: false },
]) {
  test(`UI-007: Player can scroll yaku without moving navigation inside iPhone PWA safe areas (${outcome}, ${winnerCount} winners)`, async ({
    page,
    context,
    request,
  }) => {
    test.setTimeout(120_000);
    const [administrator, ...players] = await createTestAccounts(request, 5);
    // Account registration runs concurrently; ron tabs use numeric person ID order.
    const winners = players.slice(0, winnerCount).sort((a, b) => a.id - b.id);
    const authorized = await request.post(`${process.env.FREY_URL}/v2/common.Frey/Authorize`, {
      data: administrator,
    });
    await expect(authorized).toBeOK();
    const credentials = await authorized.json();
    const headers = {
      'X-Current-Person-Id': String(credentials.personId),
      'X-Auth-Token': credentials.authToken,
    };
    async function rpc(method: string, data: object) {
      const response = await request.post(`${process.env.MIMIR_URL}/v2/common.Mimir/${method}`, {
        headers,
        data,
      });
      await expect(response).toBeOK();
      return response.json();
    }
    const presets = await rpc('GetRulesets', {});
    const { eventId } = await rpc('CreateEvent', {
      requestId: randomUUID(),
      type: 'EVENT_TYPE_TOURNAMENT',
      title: `TEST UI-007 ${randomUUID()}`,
      timezone: 'UTC',
      duration: 75,
      rulesetConfig: {
        ...presets.rulesets[presets.rulesetIds.indexOf('rrc')],
        useAggregatedYakuhai: aggregated,
        withAtamahane: false,
        withAbortives: false,
      },
    });
    for (const player of players) await rpc('RegisterPlayer', { eventId, playerId: player.id });
    await rpc('StartGame', {
      requestId: randomUUID(),
      eventId,
      players: players.map((player) => player.id),
    });
    await rpc('StartTimer', { eventId });

    await test.step('Open yaku selection in a real session', async () => {
      await page.goto(process.env.TYR_URL!);
      await page.getByTestId('tyr-login-email').fill(players[0].email);
      await page.getByTestId('tyr-login-password').fill(players[0].password);
      await page.getByTestId('tyr-login-submit').click();
      await page.getByTestId(`tyr-event-select-event-${eventId}`).click();
      await page.getByTestId('tyr-table-add-round').click();
      await page.getByTestId(`tyr-table-outcome-${outcome}`).click();
      for (const player of winners)
        await page
          .getByTestId(/^tyr-select-player-(self|shimocha|toimen|kamicha)$/)
          .filter({ hasText: player.title })
          .getByTestId(/-win$/)
          .click();
      if (outcome === 'ron')
        await page
          .getByTestId(/^tyr-select-player-(self|shimocha|toimen|kamicha)$/)
          .filter({ hasText: players[3].title })
          .getByTestId(/-lose$/)
          .click();
      await page.getByTestId('tyr-select-player-next').click();
      await expect(page.getByTestId('tyr-hand')).toBeVisible();
    });

    const touch = await context.newCDPSession(page);
    await touch.send('Emulation.setTouchEmulationEnabled', { enabled: true });
    const app = page.getByTestId('tyr-app');
    const screen = page.getByTestId('tyr-screen-handSelect');

    for (const { name, width, height, insets } of [
      {
        name: 'portrait PWA',
        width: 393,
        height: 852,
        insets: { top: 62, bottom: 34, left: 0, right: 0 },
      },
      {
        name: 'landscape PWA',
        width: 852,
        height: 393,
        insets: { top: 0, bottom: 21, left: 62, right: 62 },
      },
      {
        name: 'browser without safe areas',
        width: 393,
        height: 759,
        insets: { top: 0, bottom: 0, left: 0, right: 0 },
      },
    ]) {
      await test.step(`Keep navigation visible in ${name}`, async () => {
        await page.setViewportSize({ width, height });
        await touch.send('Emulation.setSafeAreaInsetsOverride', { insets });
        await expect(app).toHaveCSS('top', `${insets.top}px`);
        await expect(app).toHaveCSS('height', `${height - insets.top - insets.bottom}px`);
        await expect.poll(() => screen.evaluate((el) => el.scrollHeight - el.clientHeight)).toBe(0);
        await expect.poll(() => screen.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0);
        expect(
          await page.evaluate(
            () => document.scrollingElement!.scrollWidth - document.documentElement.clientWidth
          )
        ).toBe(0);

        for (const [index, player] of winners.entries()) {
          const prefix = `tyr-hand-player-${player.id}`;
          const yakuList = page.getByTestId(`${prefix}-list`);
          if (index > 0) await page.getByTestId('tyr-hand-player-tab-next').tap();
          await expect(yakuList).toBeInViewport({ ratio: 1 });
          await expect
            .poll(() => yakuList.evaluate((el) => el.scrollWidth - el.clientWidth))
            .toBe(0);

          const assertControlsInSafeArea = async () => {
            const bounds = (await app.boundingBox())!;
            for (const id of [
              'tyr-hand-player-tab-previous',
              'tyr-hand-player-tab-next',
              'tyr-hand-back',
              'tyr-hand-next',
              `${prefix}-dora-select`,
              `${prefix}-fu-select`,
            ]) {
              const control = (await page.getByTestId(id).boundingBox())!;
              expect(control.y).toBeGreaterThanOrEqual(bounds.y);
              expect(control.y + control.height).toBeLessThanOrEqual(bounds.y + bounds.height);
              expect(control.x).toBeGreaterThanOrEqual(bounds.x);
              expect(control.x + control.width).toBeLessThanOrEqual(bounds.x + bounds.width);
            }
          };
          await assertControlsInSafeArea();
          await yakuList.evaluate((el) => {
            el.scrollTop = 0;
          });
          const listBounds = (await yakuList.boundingBox())!;
          const swipeUp = async () => {
            const x = listBounds.x + listBounds.width / 2;
            const y = listBounds.y + listBounds.height * 0.8;
            await touch.send('Input.dispatchTouchEvent', {
              type: 'touchStart',
              touchPoints: [{ x, y }],
            });
            for (let step = 1; step <= 6; step += 1) {
              await touch.send('Input.dispatchTouchEvent', {
                type: 'touchMove',
                touchPoints: [{ x, y: y - (listBounds.height * 0.6 * step) / 6 }],
              });
            }
            await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
          };
          await swipeUp();
          await expect.poll(() => yakuList.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
          await yakuList.evaluate((el) => {
            el.scrollTop = el.scrollHeight;
          });
          await swipeUp();
          await expect(yakuList.locator('button').last()).toBeInViewport({ ratio: 1 });
          await assertControlsInSafeArea();
          expect(await screen.evaluate((el) => el.scrollTop)).toBe(0);
          expect(await screen.evaluate((el) => el.scrollLeft)).toBe(0);
          expect(await page.evaluate(() => document.scrollingElement!.scrollTop)).toBe(0);
        }
        for (let index = 1; index < winnerCount; index += 1)
          await page.getByTestId('tyr-hand-player-tab-previous').tap();
        await expect(page.getByTestId(`tyr-hand-player-${winners[0].id}-list`)).toBeInViewport({
          ratio: 1,
        });
      });
    }
    await page.getByTestId('tyr-hand-back').tap();
    await expect(page.getByTestId('tyr-select-player-status')).toBeVisible();
  });
}
