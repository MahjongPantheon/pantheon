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
import { test } from './utils/addon-test';
import { canvasUi, expect } from './utils/skadi-canvas';
import { clickInterface, interfaceControls, interfaceScreen } from './utils/skadi-interface';
import { advanceSkadiTime, pauseSkadiTime } from './utils/skadi-clock';
import { withScreenshotsOnTestFail } from './utils/screenshots';
import { GamingProfile } from '../../Common/tsclients/proto/mimir.pb';

withScreenshotsOnTestFail();
for (const language of ['en', 'ru']) {
  test(`achievement counters share circular notification badges beside the tab title in ${language}`, async ({
    page,
    context,
  }) => {
    await context.addCookies([{ name: 'lng', value: language, url: process.env.SKADI_URL! }]);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    for (const screen of ['home', 'profile']) {
      await page.goto(
        new URL(`/screen-preview?embedded=1&screen=${screen}`, process.env.SKADI_URL).href
      );
      await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
      for (const width of [1280, 640]) {
        await page.setViewportSize({ width, height: width === 1280 ? 800 : 420 });
        for (const amount of [0, 1, 12, 100]) {
          await page.locator('.applicationCanvas').evaluate((element, value) => {
            const native = element as HTMLCanvasElement & {
              skadiState(): { achievementRewards: number; unread: number };
              skadiApply(state: object): void;
            };
            const state = native.skadiState();
            state.achievementRewards = value;
            state.unread = value;
            native.skadiApply(state);
          }, amount);
          const names = [
            'achievements-ready',
            screen === 'home' ? 'messages-unread-count' : 'profile-achievements-ready',
          ];
          await expect
            .poll(async () => {
              const current = await interfaceControls(page);
              return names.every((name) =>
                amount === 0
                  ? !current.some((c) => c.name === name && c.visible)
                  : current.find((c) => c.name === name && c.visible)?.text ===
                    String(Math.min(99, amount))
              );
            })
            .toBe(true);
          if (!amount) continue;
          const current = await interfaceControls(page);
          const counters = names.map((name) => current.find((c) => c.name === name)!);
          for (const counter of counters) {
            expect(counter.fontSize).toBeGreaterThanOrEqual(16);
            expect(Math.abs(counter.bounds.width - counter.bounds.height)).toBeLessThan(2);
            expect(counter.fontSize).toBe(counters[0].fontSize);
            expect(counter.color).toBe(counters[0].color);
            if (counter.name !== 'profile-achievements-ready') {
              const parent = current.find(
                (c) =>
                  c.name ===
                  (counter.name === 'achievements-ready' ? 'player-nickname' : 'messages-open')
              )!.bounds;
              const scale = parent.height / 72;
              expect(counter.bounds.y).toBeGreaterThan(parent.y + parent.height / 2);
              expect(
                Math.abs(
                  counter.bounds.x + counter.bounds.width - parent.x - parent.width - 4 * scale
                )
              ).toBeLessThan(2);
              expect(
                Math.abs(
                  counter.bounds.y + counter.bounds.height - parent.y - parent.height - 5 * scale
                )
              ).toBeLessThan(2);
            }
          }
          if (screen === 'profile') {
            const badge = counters[1].bounds;
            const caption = current.find(
              (c) => c.name === 'profile-tab-achievements-label'
            )!.bounds;
            const tab = current.find((c) => c.name === 'profile-tab-achievements')!.bounds;
            expect(badge.x).toBeGreaterThan(caption.x + caption.width);
            expect(
              Math.abs(badge.y + badge.height / 2 - caption.y - caption.height / 2)
            ).toBeLessThan(2);
            expect(badge.x + badge.width).toBeLessThan(tab.x + tab.width);
            expect(
              Math.abs((caption.x + badge.x + badge.width) / 2 - tab.x - tab.width / 2)
            ).toBeLessThan(2);
          }
        }
        await page.screenshot({
          path: test.info().outputPath(`notification-badges-${screen}-${width}.png`),
        });
      }
    }
  });
}

test('completed achievements offer one 2,000-coin reward and keep the claimed state across tabs', async ({
  page,
}) => {
  await page.clock.install();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(new URL('/screen-preview?embedded=1&screen=profile', process.env.SKADI_URL).href);
  await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
  const rewards = async () =>
    Number((await interfaceControls(page)).find((c) => c.name === 'achievements-ready')?.text ?? 0);
  const beforeRewards = await rewards();
  expect(beforeRewards).toBeGreaterThan(0);
  await clickInterface(page, 'profile-tab-achievements');
  expect(
    (await interfaceControls(page)).some(
      (c) => c.name === 'profile-achievements-ready' && c.visible
    )
  ).toBe(true);
  const balance = () =>
    page.evaluate(async () => {
      return (
        document.querySelector('.applicationCanvas') as HTMLCanvasElement & {
          skadiState(): { account: { coins: number } };
        }
      ).skadiState().account.coins;
    });
  expect(await balance()).toBe(12345);
  let claim = (await interfaceControls(page)).find(
    (item) => item.name.startsWith('achievement-claim-') && item.visible && item.enabled
  )!;
  expect(claim.label).toBe('Claim 2,000 coins');
  const achievementId = claim.name.replace('achievement-claim-', '');
  const rewardIcon = (await interfaceControls(page)).find(
    (item) => item.name === `achievement-reward-${achievementId}-coin`
  )!;
  expect(rewardIcon.asset).toBe('coin.svg');
  expect(rewardIcon.naturalWidth).toBeGreaterThan(0);
  const amount = (await interfaceControls(page)).find(
    (item) => item.name === `achievement-reward-${achievementId}-amount`
  )!;
  expect(amount.text).toBe('2,000');
  expect(amount.bounds.x - rewardIcon.bounds.x - rewardIcon.bounds.width).toBeLessThanOrEqual(6);
  expect(
    (await interfaceControls(page)).some((item) => item.name === 'achievement-claim-played-100')
  ).toBe(false);
  const action = canvasUi(page).getByRole('button', { name: claim.label!, exact: true });
  const originalText = await action.textContent();
  const textLayout = async () =>
    (await action.getByRole('text').all()).map(({ text, bounds }) => ({ text, bounds }));
  const originalLayout = await textLayout();
  // Hold the preview's 300 ms response while inspecting its pending controls.
  await pauseSkadiTime(page);
  await clickInterface(page, claim.name);
  await advanceSkadiTime(page, 16);
  await expect(
    canvasUi(page).getByRole('progressbar', { name: 'Loading…', exact: true })
  ).toBeVisible();
  await expect(action).toHaveText(originalText);
  expect(await textLayout()).toEqual(originalLayout);
  const spinner = await canvasUi(page)
    .getByRole('progressbar', { name: 'Loading…', exact: true })
    .boundingBox();
  expect(spinner.x).toBeGreaterThan(claim.bounds.x + claim.bounds.width * 0.75);
  expect(spinner.y).toBeGreaterThan(claim.bounds.y + claim.bounds.height / 2);
  expect(spinner.height).toBeLessThan(claim.bounds.height / 3);
  expect((await interfaceControls(page)).find((item) => item.name === claim.name)?.enabled).toBe(
    false
  );
  const pendingControls = await interfaceControls(page);
  expect(pendingControls.find((item) => item.name === 'profile-tab-games')?.enabled).toBe(true);
  expect(
    pendingControls.some(
      (item) =>
        item.type === 'TextBlock' &&
        item.text === 'Loading…' &&
        item.bounds.width > claim.bounds.width
    )
  ).toBe(false);
  await advanceSkadiTime(page, 300);
  await page.clock.resume();
  await expect.poll(balance).toBe(14345);
  await expect.poll(rewards).toBe(beforeRewards - 1);
  await expect
    .poll(async () =>
      Number(
        (await interfaceControls(page)).find((c) => c.name === 'profile-achievements-ready')
          ?.text ?? 0
      )
    )
    .toBe(beforeRewards - 1);
  const claimed = async () =>
    (await interfaceControls(page)).find((item) => item.name === claim.name);
  await expect.poll(async () => (await claimed())?.label).toBe('Reward claimed');
  expect((await claimed())?.enabled).toBe(false);
  claim = (await claimed())!;
  await page.mouse.click(
    claim.bounds.x + claim.bounds.width / 2,
    claim.bounds.y + claim.bounds.height / 2
  );
  expect(await balance()).toBe(14345);
  await clickInterface(page, 'profile-tab-games');
  await clickInterface(page, 'profile-tab-achievements');
  await expect.poll(async () => (await claimed())?.enabled).toBe(false);
  expect(await balance()).toBe(14345);
  await page.screenshot({ path: test.info().outputPath('achievement-reward-claimed.png') });
});

test('menu header and gaming profile show the same stars for every rank', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(new URL('/screen-preview?embedded=1&screen=profile', process.env.SKADI_URL).href);
  await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
  for (const [rank, title, stars] of [
    ['NOVICE', 'Novice', 1],
    ['ROOKIE', 'Rookie', 2],
    ['ADVANCED', 'Advanced', 3],
    ['EXPERT', 'Expert', 4],
    ['MASTER', 'Master', 5],
    ['GRANDMASTER', 'Grandmaster', 6],
  ] as const) {
    await page.locator('.applicationCanvas').evaluate((canvas: any, value) => {
      const state = canvas.skadiState();
      state.account.rating.rank = value;
      state.profile.rating.rank = value;
      canvas.skadiApply(state);
    }, rank);
    const badges = async () =>
      (await interfaceControls(page)).filter((control) =>
        ['player-rank', 'profile-rank-stars'].includes(control.name)
      );
    await expect
      .poll(async () => {
        const drawn = await badges();
        return (
          drawn.length === 2 &&
          drawn.every(
            (badge) =>
              badge.visible &&
              badge.label === title &&
              (badge.naturalWidth ?? 0) > 0 &&
              badge.asset === `ranks/rating-stars-${stars}.svg`
          )
        );
      })
      .toBe(true);
    const sources = [...new Set((await badges()).map((badge) => badge.source!))];
    expect(sources).toHaveLength(1);
    const count = await page.evaluate(
      async (asset) => {
        const artwork = new DOMParser().parseFromString(
          await (await fetch(`/assets/${asset}`)).text(),
          'image/svg+xml'
        );
        return artwork.querySelectorAll('svg > use').length;
      },
      (await badges())[0].asset!
    );
    expect(count, `${title} has the same star artwork in both places`).toBe(stars);
  }
  await page.screenshot({ path: test.info().outputPath('consistent-grandmaster-stars.png') });
});

test('tab headers have square bottom-left corners in active and inactive states', async ({
  page,
}, info) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(new URL('/screen-preview?embedded=1&screen=profile', process.env.SKADI_URL).href);
  await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
  for (const width of [1280, 640]) {
    await page.setViewportSize({ width, height: width === 1280 ? 800 : 420 });
    for (const active of ['Games', 'Achievements', 'Game history']) {
      const tab = canvasUi(page).getByRole('tab', { name: active, exact: true });
      await tab.click();
      await expect(tab).toHaveAttribute('aria-selected', 'true');
      await page.evaluate(() => window.__skadiUi.frame());
      const shapes = await page.locator('.applicationCanvas').evaluate((canvas: any) => {
        const controls = canvas.skadiControls();
        const panels = canvas.skadiScene().panels;
        const find = (rect: number[]) =>
          panels.find((panel: any) =>
            panel.rect.every((value: number, index: number) => Math.abs(value - rect[index]) < 0.01)
          );
        const tabs = controls.filter((item: any) => item.role === 'tab');
        const [x, y, w, h] = controls.find((item: any) => item.command === 'profile').rect;
        return {
          tabs: tabs.map((item: any) => find(item.rect)?.outline),
          body: find([x, y + 48, w, h - 48])?.outline,
        };
      });
      const corner = (outline: number[][], right: boolean, bottom: boolean) => {
        expect(outline).toBeTruthy();
        const x = (right ? Math.max : Math.min)(...outline.map((point) => point[0]));
        const y = (bottom ? Math.max : Math.min)(...outline.map((point) => point[1]));
        return outline.some(
          (point) => Math.abs(point[0] - x) < 0.01 && Math.abs(point[1] - y) < 0.01
        );
      };
      expect(shapes.tabs).toHaveLength(3);
      for (const outline of shapes.tabs) {
        expect(corner(outline, false, true)).toBe(true);
        expect(corner(outline, true, false)).toBe(false);
      }
      expect(corner(shapes.body, false, true)).toBe(false);
      expect(corner(shapes.body, true, false)).toBe(true);
    }
    await page.screenshot({ path: info.outputPath(`square-tab-corners-${width}.png`) });
  }
});

test('gaming profile opens from the player name on home and lobby screens, with graphs, hand artwork and achievements', async ({
  page,
  request,
}, info) => {
  test.setTimeout(90000);
  const [person] = await createTestAccounts(request, 1);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(process.env.SKADI_URL!);
  await interfaceScreen(page, 'login');
  await chooseLogin(page);
  await authUi(page).getByLabel('Email', { exact: true }).fill(person.email);
  await authUi(page).getByLabel('Password', { exact: true }).fill(person.password);
  await clickInterface(page, 'login-submit');
  await interfaceScreen(page, 'home');
  await expect(
    canvasUi(page).getByRole('button', { name: 'Gaming profile', exact: true })
  ).toHaveCount(0);
  const homeControls = await interfaceControls(page);
  const homePlayer = homeControls.find((control) => control.name === 'player-nickname')!;
  const nickname = homeControls.find((control) => control.name === 'player-nickname-label')!.text!;
  await clickInterface(page, 'player-nickname');
  await interfaceScreen(page, 'profile');
  await expect(
    canvasUi(page).getByText('Your first completed game at Little Sparrow will appear here.', {
      exact: true,
    })
  ).toBeVisible();
  const header = canvasUi(page).getByRole('region', { name: 'Player information' });
  await expect(header.getByRole('button')).toHaveCount(0);
  await expect(header.getByText(nickname, { exact: true })).toBeVisible();
  await expect(header.getByRole('img', { name: 'Novice', exact: true })).toBeVisible();
  await expect(header.getByText('0 RP', { exact: true })).toBeVisible();
  const controls = await interfaceControls(page);
  expect(controls.some((control) => control.name === 'profile-title')).toBe(false);
  const profilePlayer = controls.find((control) => control.name === 'player-nickname')!.bounds;
  expect(profilePlayer.width).toBe(homePlayer.bounds.width);
  expect(profilePlayer.height).toBe(homePlayer.bounds.height);
  expect(profilePlayer.y).toBe(homePlayer.bounds.y);
  for (const name of ['player-nickname-label', 'player-rating']) {
    const profileText = controls.find((control) => control.name === name)!;
    const menuText = homeControls.find((control) => control.name === name)!;
    expect(profileText.fontFamily).toBe(menuText.fontFamily);
    expect(profileText.fontSize).toBe(menuText.fontSize);
    expect(profileText.bounds.width).toBe(menuText.bounds.width);
    expect(profileText.bounds.height).toBe(menuText.bounds.height);
    expect(profileText.bounds.y).toBe(menuText.bounds.y);
    expect(profileText.bounds.x - profilePlayer.x).toBe(menuText.bounds.x - homePlayer.bounds.x);
  }
  const historyIndex = await page.evaluate(() => history.state.skadiNavigation.index);
  await clickInterface(page, 'player-nickname');
  expect(await page.evaluate(() => history.state.skadiNavigation.index)).toBe(historyIndex);
  await canvasUi(page).getByRole('button', { name: 'Back', exact: true }).focus();
  await page.keyboard.press('Tab');
  const gamesTab = canvasUi(page).getByRole('tab', { name: 'Games', exact: true });
  const achievementsTab = canvasUi(page).getByRole('tab', { name: 'Achievements', exact: true });
  await expect(gamesTab).toBeFocused();
  await gamesTab.press('ArrowRight');
  await expect(achievementsTab).toBeFocused();
  await expect(canvasUi(page).getByText('No yakuman achieved yet.', { exact: true })).toBeVisible();
  await clickInterface(page, 'menu-back');
  await interfaceScreen(page, 'home');
  await clickInterface(page, 'common-lobby');
  await interfaceScreen(page, 'lobby');
  const player = canvasUi(page).getByRole('region', { name: 'Player information' });
  await expect(player.getByRole('img', { name: 'Novice', exact: true })).toBeVisible();
  await expect(player.getByText('0 RP', { exact: true })).toBeVisible();
  await expect(player.getByRole('button')).toBeVisible();
  const profile = GamingProfile.initialize({
    rating: { personId: person.id, rank: 'ADVANCED', rating: 600.125 },
    rankMin: 300,
    rankMax: 900,
    matches: 2,
    placements: [
      { matchId: 'one', number: 1, place: 4, score: 12000, finishedAt: '2026-11-29T10:00:00Z' },
      { matchId: 'two', number: 2, place: 1, score: 45000, finishedAt: '2026-11-29T12:00:00Z' },
    ],
    places: [1, 0, 0, 1],
    windWins: [1, 1, 0, 2],
    riichiWins: 2,
    openWins: 1,
    damatenWins: 1,
    bestHand: JSON.stringify({
      playerId: person.id,
      players: [person.id, 2, 3, 4],
      wind: 0,
      style: 'riichi',
      han: 6,
      fu: 30,
      yakuman: 0,
      yaku: { 36: 1, 32: 1, 53: 3, 55: 1 },
      dora: 4,
      value: 3000,
      hand: [4, 8, 12, 20, 24, 28, 40, 44, 48, 76, 80, 84, 18, 19],
      winningTile: 19,
      melds: [],
      indicators: [12],
      ura: [],
      round: 0,
      tsumo: true,
      redDora: true,
    }),
    achievements: [
      {
        id: 'yakuman-8',
        title: 'Daisangen',
        category: 'Yakuman',
        progress: 1,
        target: 1,
        unlockedAt: '2026-11-29T12:00:00Z',
      },
    ],
  });
  await page.route('**/common.Mimir/GetGamingProfile', (route) =>
    route.fulfill({
      contentType: 'application/protobuf',
      body: Buffer.from(GamingProfile.encode(profile)),
    })
  );
  await clickInterface(page, 'player-nickname');
  await interfaceScreen(page, 'profile');
  await clickInterface(page, 'profile-tab-games');
  const profileControls = await interfaceControls(page);
  const profileViewer = profileControls.find((control) => control.name === 'gaming-profile')!;
  const profileContent = profileControls.find(
    (control) => control.name === 'gaming-profile-content'
  )!;
  const scale = (await page.locator('.applicationCanvas').boundingBox())!.width / 1280;
  const tabbed = profileControls.find((control) => control.name === 'profile')!;
  const pageBounds = profileControls.find(
    (control) => control.name === 'profile-page-games'
  )!.bounds;
  const tab = profileControls.find((control) => control.name === 'profile-tab-games')!.bounds;
  const canvas = (await page.locator('.applicationCanvas').boundingBox())!;
  const playerBlock = profileControls.find((control) => control.name === 'player-nickname')!.bounds;
  expect(tabbed.bounds.x - canvas.x).toBeCloseTo(16 * scale, 0);
  expect(canvas.x + canvas.width - tabbed.bounds.x - tabbed.bounds.width).toBeCloseTo(
    16 * scale,
    0
  );
  expect(canvas.y + canvas.height - tabbed.bounds.y - tabbed.bounds.height).toBeCloseTo(
    16 * scale,
    0
  );
  expect(tabbed.bounds.y - playerBlock.y - playerBlock.height).toBeCloseTo(16 * scale, 0);
  expect(pageBounds.x - tabbed.bounds.x).toBeCloseTo(16 * scale, 0);
  expect(pageBounds.y - tab.y - tab.height).toBeCloseTo(16 * scale, 0);
  expect(profileViewer.metadata?.contentPadding).toBe(0);
  expect(profileContent.bounds.x).toBeCloseTo(pageBounds.x, 0);
  expect(profileContent.bounds.y).toBeCloseTo(pageBounds.y, 0);
  expect(profileControls.some((control) => control.name === 'profile-scope')).toBe(false);
  expect(profileControls.find((control) => control.name === 'profile-rank')!.bounds.y).toBeCloseTo(
    pageBounds.y,
    0
  );
  await expect(canvasUi(page).getByText('Rank: Advanced · 600 RP', { exact: true })).toBeVisible();
  await expect(canvasUi(page).getByRole('img', { name: 'Advanced', exact: true })).toBeVisible();
  const rankStars = profileControls.find((control) => control.name === 'profile-rank-stars')!;
  const rankText = profileControls.find((control) => control.name === 'profile-rank')!;
  expect(rankStars.asset).toBe('ranks/rating-stars-3.svg');
  const artwork = await page.evaluate(
    async (asset) => (await fetch(`/assets/${asset}`)).text(),
    rankStars.asset!
  );
  expect(artwork.match(/<use\b[^>]*href="#star"/g)).toHaveLength(3);
  expect(rankStars.naturalWidth).toBeGreaterThan(0);
  expect(rankText.bounds.x).toBeGreaterThan(rankStars.bounds.x + rankStars.bounds.width);
  await expect(canvasUi(page).getByText('300 RP', { exact: true })).toBeVisible();
  await expect(canvasUi(page).getByText('900 RP', { exact: true })).toBeVisible();
  await expect(
    canvasUi(page).getByRole('img', { name: /Placements, oldest to newest/ })
  ).toBeVisible();
  await page.screenshot({ path: info.outputPath('gaming-profile-history.png') });
  await page.mouse.move(900, 530);
  await page.mouse.wheel(0, 5000);
  await page.evaluate(() => window.__skadiUi.scroll('gaming-profile', 0.62));
  await page.evaluate(() => window.__skadiUi.frame());
  await expect(canvasUi(page).getByText('6 han · 30 fu', { exact: true })).toBeVisible();
  await expect
    .poll(
      async () =>
        (await interfaceControls(page)).find(
          (item) => item.name === 'profile-best-winning-tile-face'
        )?.naturalWidth ?? 0
    )
    .toBeGreaterThan(0);
  const charts = await interfaceControls(page);
  const styles = charts.find((control) => control.name === 'profile-winning-hands')!;
  const winds = charts.find((control) => control.name === 'profile-seat-winds')!;
  expect(styles.bounds.y).toBe(winds.bounds.y);
  expect(winds.bounds.x).toBeGreaterThan(styles.bounds.x + styles.bounds.width);
  await expect(canvasUi(page).getByText('Riichi: 2 (50%)', { exact: true })).toBeVisible();
  await expect(canvasUi(page).getByText('North: 2 (50%)', { exact: true })).toBeVisible();
  await expect(canvasUi(page).getByText('West: 0 (0%)', { exact: true })).toBeVisible();
  const scrolledTop = charts.find((control) => control.name === 'profile-rank')!.bounds.y;
  await clickInterface(page, 'profile-tab-achievements');
  await expect(
    canvasUi(page).getByRole('tabpanel', { name: 'Achievements', exact: true })
  ).toBeVisible();
  await expect(canvasUi(page).getByRole('tabpanel', { name: 'Games', exact: true })).toBeHidden();
  await achievementsTab.press('ArrowLeft');
  await expect(gamesTab).toBeFocused();
  const restored = await interfaceControls(page);
  expect(restored.find((control) => control.name === 'profile-rank')!.bounds.y).toBeCloseTo(
    scrolledTop,
    0
  );
  await page.screenshot({ path: info.outputPath('gaming-profile-hand.png') });
  for (const width of [1280, 640]) {
    await page.setViewportSize({ width, height: width === 1280 ? 800 : 420 });
    await page.evaluate(() => window.__skadiUi.scroll('gaming-profile', 1));
    await page.evaluate(() => window.__skadiUi.frame());
    const rendered = await interfaceControls(page);
    const viewport = rendered.find((control) => control.name === 'gaming-profile')!.bounds;
    for (const name of ['profile-winning-hands', 'profile-seat-winds']) {
      const bounds = rendered.find((control) => control.name === name)!.bounds;
      expect(bounds.y).toBeGreaterThanOrEqual(viewport.y);
      expect(bounds.y + bounds.height).toBeLessThanOrEqual(viewport.y + viewport.height - 7);
    }
    await page.screenshot({ path: info.outputPath(`gaming-profile-distributions-${width}.png`) });
  }
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.evaluate(() => window.__skadiUi.frame());
  await clickInterface(page, 'profile-tab-achievements');
  await expect(canvasUi(page).getByText('★ Daisangen', { exact: true })).toBeVisible();
  await page.screenshot({ path: info.outputPath('gaming-profile-achievements.png') });
  await clickInterface(page, 'menu-back');
  await interfaceScreen(page, 'lobby');
});

test('a single placement is visible as a point in the gaming profile graph', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(new URL('/screen-preview?embedded=1&screen=profile', process.env.SKADI_URL).href);
  await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
  await page.evaluate(() => {
    const canvas = document.querySelector<
      HTMLCanvasElement & {
        skadiState(): { profile: { placements: object[]; matches: number } };
        skadiApply(state: object): void;
      }
    >('.applicationCanvas');
    if (!canvas) throw new Error('The game canvas is unavailable');
    const state = canvas.skadiState();
    state.profile.placements = [
      { ...state.profile.placements[0], number: 1, place: 2, friendly: false },
    ];
    state.profile.matches = 1;
    canvas.skadiApply(state);
  });
  const graph = canvasUi(page).getByRole('img', {
    name: 'Placements, oldest to newest: 2',
    exact: true,
  });
  await expect(graph).toBeVisible();
  const bounds = await graph.boundingBox();
  const screenshot = await page.screenshot({
    path: test.info().outputPath('single-placement.png'),
    scale: 'css',
  });
  const gold = await page.evaluate(
    async ({ source, center }) => {
      const image = new Image();
      image.src = 'data:image/png;base64,' + source;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.width;
      canvas.height = image.height;
      const context = canvas.getContext('2d')!;
      context.drawImage(image, 0, 0);
      const { data } = context.getImageData(
        Math.floor(center.x - 8),
        Math.floor(center.y - 8),
        17,
        17
      );
      let count = 0;
      for (let i = 0; i < data.length; i += 4) {
        if (
          Math.abs(data[i] - 241) < 3 &&
          Math.abs(data[i + 1] - 211) < 3 &&
          Math.abs(data[i + 2] - 155) < 3
        )
          count++;
      }
      return count;
    },
    {
      source: screenshot.toString('base64'),
      center: { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 3 },
    }
  );
  expect(gold).toBeGreaterThan(30);
});
