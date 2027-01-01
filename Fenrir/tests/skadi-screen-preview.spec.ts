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
import { canvasUi } from './utils/skadi-canvas';
import { clickSceneTile } from './utils/skadi-hud';
import { expect, type Frame, type Page } from '@playwright/test';

test.use({ viewport: { width: 1440, height: 1000 } });

test.beforeEach(async ({ request }) => {
  const app = await request.get(process.env.SKADI_URL!);
  test.skip(
    !(await app.text()).includes('/@vite/client'),
    'The screen gallery is development-only'
  );
});

type CanvasControl = {
  id: string;
  name: string;
  role: string;
  visible: boolean;
  alpha: number;
  enabled: boolean;
  expanded?: boolean;
  inViewport: boolean;
  text: string;
  renderedText?: string;
  source?: string;
  label: string;
  bounds: { x: number; y: number; width: number; height: number };
};

async function controls(frame: Frame): Promise<CanvasControl[]> {
  return frame
    .locator('.applicationCanvas')
    .evaluate((canvas: HTMLCanvasElement) =>
      (canvas as HTMLCanvasElement & { skadiControls(): CanvasControl[] }).skadiControls()
    );
}

async function selectScreen(page: Page, id: string) {
  await page.getByLabel('Screen', { exact: true }).selectOption(id);
  await expect(page.locator('output')).not.toHaveText('Loading preview…', { timeout: 60000 });
  await expect(page.locator('output')).toContainText('Ready');
  const frame = page
    .frames()
    .find(
      (entry) => entry.parentFrame() && new URL(entry.url()).searchParams.get('screen') === id
    )!;
  expect(frame).toBeTruthy();
  await expect(frame.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
  return frame;
}

async function clickControl(page: Page, frame: Frame, name: string) {
  await expect
    .poll(async () =>
      (await controls(frame)).find((control) => control.name === name && control.visible)
    )
    .toBeTruthy();
  const control = (await controls(frame)).find((entry) => entry.name === name && entry.visible)!;
  const bounds = frame.parentFrame()
    ? await (await frame.frameElement()).boundingBox()
    : { x: 0, y: 0 };
  await page.mouse.click(
    bounds!.x + control.bounds.x + control.bounds.width / 2,
    bounds!.y + control.bounds.y + control.bounds.height / 2
  );
}

function errorsAndConnections(page: Page) {
  const errors: string[] = [];
  const connections: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('request', (request) => {
    if (/\/(twirp|socket\.io|replays)(\/|\?)/.test(request.url())) connections.push(request.url());
  });
  return { errors, connections };
}

test('tournament previews show distinct seating, countdown and playing states', async ({
  page,
}, info) => {
  test.setTimeout(120000);
  const observed = errorsAndConnections(page);
  await page.goto(new URL('/screen-preview?screen=tournament-seated', process.env.SKADI_URL).href);
  for (const [screen, ready, enabled, ownStatus, lastStatus, watchEnabled] of [
    ['tournament-seated', 'Ready', true, 'Waiting', 'Ready', true],
    ['tournament-waiting', 'Ready ✓', true, 'Ready', 'Waiting', false],
    ['tournament-playing', 'Ready ✓', false, 'Ready', 'Ready', true],
  ] as const) {
    const frame = await selectScreen(page, screen);
    const current = await controls(frame);
    expect(current.some((control) => control.name === 'tournament-status')).toBe(false);
    expect(current.find((control) => control.name === 'lobby-title')?.text).toBe(
      'Winter tournament'
    );
    expect(current.find((control) => control.name === 'tournament-table')?.text).toBe(
      'Your table · #1'
    );
    expect(current.filter((control) => control.name.startsWith('tournament-player-'))).toHaveLength(
      4
    );
    expect(current.find((control) => control.name === 'tournament-player-101')?.text).toBe(
      'Preview player'
    );
    expect(current.find((control) => control.name === 'tournament-player-104')?.text).toBe(
      'Player 4'
    );
    expect(current.find((control) => control.name === 'tournament-seat-status-101')).toMatchObject({
      label: ownStatus,
    });
    const artwork = await frame.evaluate(() => window.__skadiUi.controls());
    const statusIcon = artwork.find(
      (control) => control.name === 'tournament-seat-status-101'
    )?.source;
    const checkmark = artwork.find((control) => control.name === 'tournament-ready-icon')?.source;
    expect(statusIcon).toBeTruthy();
    if (ownStatus === 'Ready') expect(statusIcon).toBe(checkmark);
    else expect(statusIcon).not.toBe(checkmark);
    expect(current.find((control) => control.name === 'tournament-seat-status-104')?.label).toBe(
      lastStatus
    );
    expect(
      current.filter((control) => control.name.startsWith('tournament-wind-')).map((c) => c.label)
    ).toEqual(['東', '南', '西', '北']);
    const readyControl = current.find((control) => control.name === 'tournament-ready')!;
    const watch = current.find((control) => control.name === 'watch-games')!;
    expect(readyControl).toMatchObject({
      label: ready,
      enabled,
    });
    expect(watch.enabled).toBe(watchEnabled);
    const scale = (await frame.locator('.applicationCanvas').boundingBox())!.width / 1280;
    const table = current.find((control) => control.name === 'tournament-table-panel')!;
    const lobby = current.find((control) => control.name === 'lobby-panel')!;
    const chat = current.find((control) => control.name === 'lobby-chat')!;
    expect(table.bounds.width).toBeCloseTo(256 * scale, 0);
    expect(table.bounds.x - lobby.bounds.x - lobby.bounds.width).toBeCloseTo(16 * scale, 0);
    expect(table.bounds.y + table.bounds.height).toBeCloseTo(
      lobby.bounds.y + lobby.bounds.height,
      0
    );
    const rules = current.find((control) => control.name === 'lobby-rules')!;
    expect(rules.enabled).toBe(true);
    expect(chat.bounds.y).toBeCloseTo(rules.bounds.y, 0);
    expect(watch.bounds.y - rules.bounds.y - rules.bounds.height).toBeCloseTo(16 * scale, 0);
    const rows = current.filter((control) => control.name.startsWith('tournament-player-'));
    rows.forEach((row, index) => {
      expect(row.bounds.x).toBe(rows[0].bounds.x);
      expect(row.bounds.y).toBeGreaterThan(table.bounds.y);
      expect(row.bounds.x + row.bounds.width).toBeLessThan(table.bounds.x + table.bounds.width);
      if (index)
        expect(row.bounds.y).toBeGreaterThan(
          rows[index - 1].bounds.y + rows[index - 1].bounds.height
        );
    });
    expect(readyControl.bounds.x).toBe(watch.bounds.x);
    expect(readyControl.bounds.width).toBeCloseTo(72 * scale, 0);
    expect(readyControl.bounds.height).toBeCloseTo(72 * scale, 0);
    expect(readyControl.bounds.y - watch.bounds.y - watch.bounds.height).toBeCloseTo(16 * scale, 0);
    expect(current.some((control) => control.name === 'tournament-ready-icon')).toBe(true);
    expect(current.some((control) => control.name === 'join-match' && control.visible)).toBe(false);
    if (screen === 'tournament-waiting') {
      const countdown = current.find((control) => control.name === 'tournament-ready-seconds')!;
      const count = async () =>
        (await controls(frame)).find((control) => control.name === 'tournament-ready-seconds')!
          .text;
      expect(Number(countdown.text)).toBeGreaterThan(0);
      expect(Number(countdown.text)).toBeLessThanOrEqual(180);
      expect(
        Math.abs(
          readyControl.bounds.x +
            readyControl.bounds.width -
            countdown.bounds.x -
            countdown.bounds.width -
            2 * scale
        )
      ).toBeLessThanOrEqual(1);
      expect(
        Math.abs(
          readyControl.bounds.y +
            readyControl.bounds.height -
            countdown.bounds.y -
            countdown.bounds.height -
            2 * scale
        )
      ).toBeLessThanOrEqual(1);
      const initial = await count();
      await expect.poll(count, { timeout: 5000 }).not.toBe(initial);
      await clickControl(page, frame, 'tournament-ready');
      await expect
        .poll(
          async () =>
            (await controls(frame)).find((control) => control.name === 'tournament-ready')?.label
        )
        .toBe('Ready');
      expect(
        (await controls(frame)).find((control) => control.name === 'watch-games')!.enabled
      ).toBe(false);
      await clickControl(page, frame, 'tournament-ready');
      await expect
        .poll(
          async () =>
            (await controls(frame)).find((control) => control.name === 'tournament-ready')?.label
        )
        .toBe('Ready ✓');
    } else
      expect(current.some((control) => control.name === 'tournament-ready-seconds')).toBe(false);
    await frame
      .locator('.applicationCanvas')
      .screenshot({ path: info.outputPath(`${screen}.png`) });
  }
  expect(observed.errors).toEqual([]);
  expect(observed.connections).toEqual([]);
});

test('tournament lobbies without an unfinished own table give chat the full height', async ({
  page,
}) => {
  await page.goto(
    new URL('/screen-preview?screen=tournament-unseated', process.env.SKADI_URL).href
  );
  for (const screen of ['tournament-unseated', 'tournament-finished'] as const) {
    const frame = await selectScreen(page, screen);
    const current = await controls(frame);
    expect(current.some((control) => control.name === 'tournament-table-panel')).toBe(false);
    expect(current.some((control) => control.name.startsWith('tournament-player-'))).toBe(false);
    const chat = current.find((control) => control.name === 'lobby-chat')!;
    const rules = current.find((control) => control.name === 'lobby-rules')!;
    const watch = current.find((control) => control.name === 'watch-games')!;
    expect(chat.bounds.y).toBeCloseTo(rules.bounds.y, 0);
    expect(watch.bounds.y).toBeGreaterThanOrEqual(rules.bounds.y + rules.bounds.height);
    expect(chat.bounds.height).toBeGreaterThan(400);
  }
});

test('common lobby actions are centered without a panel and event actions stay beside chat', async ({
  page,
}, info) => {
  test.setTimeout(120000);
  const observed = errorsAndConnections(page);
  for (const [screen, names] of [
    ['lobby', ['join-match', 'practice']],
    ['guest', ['join-match', 'practice']],
    ['event-lobby', ['lobby-rules', 'watch-games', 'join-match']],
    ['tournament-seated', ['lobby-rules', 'watch-games']],
  ] as const) {
    await page.goto(
      new URL(`/screen-preview?embedded=1&screen=${screen}`, process.env.SKADI_URL).href
    );
    await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true', {
      timeout: 60000,
    });
    for (const width of [1280, 640]) {
      await page.setViewportSize({ width, height: width === 1280 ? 800 : 420 });
      await page.evaluate(
        () =>
          new Promise<void>((resolve) => {
            requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
          })
      );
      const current = await controls(page.mainFrame());
      const chat = current.find((control) => control.name === 'lobby-chat')!;
      const common = screen === 'lobby' || screen === 'guest';
      const scale = width / 1280;
      const panel = current.find((control) => control.name === 'lobby-panel')!;
      const heading = current.find((control) => control.name === 'lobby-title')!;
      const player = current.find((control) => control.name === 'player-nickname')!;
      const canvas = (await page.locator('.applicationCanvas').boundingBox())!;
      if (!common) {
        expect(panel.bounds.x - canvas.x).toBeCloseTo(16 * scale, 0);
        expect(panel.bounds.y - player.bounds.y - player.bounds.height).toBeCloseTo(16 * scale, 0);
      }
      if (screen !== 'guest') {
        const title = player;
        const nickname = current.find((control) => control.name === 'player-nickname-label')!;
        const rating = current.find((control) => control.name === 'player-rating')!;
        const stars = current.find((control) => control.name === 'player-rank')!;
        expect(title.bounds.width).toBeCloseTo(400 * scale, 0);
        expect(rating.bounds.x).toBeGreaterThan(nickname.bounds.x + nickname.bounds.width);
        expect(stars.visible).toBe(true);
        expect(stars.bounds.y).toBeGreaterThan(title.bounds.y);
        expect(stars.bounds.y + stars.bounds.height).toBeLessThanOrEqual(rating.bounds.y);
        expect(
          Math.abs(
            stars.bounds.x + stars.bounds.width / 2 - rating.bounds.x - rating.bounds.width / 2
          )
        ).toBeLessThanOrEqual(1);
        expect(rating.bounds.x + rating.bounds.width).toBeLessThanOrEqual(
          title.bounds.x + title.bounds.width + 1
        );
        expect(rating.bounds.y + rating.bounds.height).toBeLessThanOrEqual(
          title.bounds.y + title.bounds.height + 2
        );
      }
      if (common) {
        expect(panel).toBeUndefined();
        expect(heading).toBeUndefined();
        expect(chat).toBeUndefined();
        expect(current.some((control) => control.name === 'watch-games')).toBe(false);
        expect(current.some((control) => control.name === 'friendly-match')).toBe(false);
        expect(
          current.some((control) =>
            ['cafe-welcome', 'chat-message', 'chat-scrollbar', 'send-message'].includes(
              control.name
            )
          )
        ).toBe(false);
      } else {
        expect(heading.renderedText).toBe(heading.text);
        expect(heading.bounds.y + heading.bounds.height).toBeLessThanOrEqual(chat.bounds.y);
      }
      for (const [index, name] of names.entries()) {
        const action = current.find((control) => control.name === name)!;
        const icon = current.find((control) => control.name === name + '-icon')!;
        expect(action.visible).toBe(true);
        expect(action.bounds.width).toBeCloseTo((common ? 400 : 72) * scale, 0);
        expect(action.bounds.height).toBeCloseTo(72 * scale, 0);
        if (common) {
          expect(action.bounds.x - canvas.x).toBeCloseTo(120 * scale, 0);
          expect(action.bounds.y - canvas.y).toBeCloseTo((240 + index * 104) * scale, 0);
          const label = current.find((control) => control.name === name + '-label')!;
          expect(label.text).toBe(action.label);
          expect(label.visible).toBe(true);
          expect(label.bounds.x).toBeGreaterThan(icon.bounds.x + icon.bounds.width);
        } else {
          expect(action.bounds.x - chat.bounds.x - chat.bounds.width).toBeCloseTo(16 * scale, 0);
        }
        expect(icon.bounds.width).toBeCloseTo((common ? 32 : 30) * scale, 0);
        expect(icon.bounds.height).toBeCloseTo((common ? 32 : 30) * scale, 0);
        if (index) {
          const previous = current.find((control) => control.name === names[index - 1])!;
          expect(action.bounds.y - previous.bounds.y - previous.bounds.height).toBeCloseTo(
            (common ? 32 : 16) * scale,
            0
          );
        } else if (!common && screen !== 'tournament-seated')
          expect(action.bounds.y).toBeCloseTo(chat.bounds.y, 0);
      }
      const send = current.find((control) => control.name === 'send-message')!;
      if (common) expect(send).toBeUndefined();
      else
        expect(send.bounds.x + send.bounds.width).toBeCloseTo(chat.bounds.x + chat.bounds.width, 0);
      await page.screenshot({ path: info.outputPath(`lobby-actions-${screen}-${width}.png`) });
      if (!common) {
        const rules = current.find((control) => control.name === 'lobby-rules')!;
        expect(rules.enabled).toBe(true);
        await clickControl(page, page.mainFrame(), 'lobby-rules');
        await expect
          .poll(
            async () =>
              (await controls(page.mainFrame())).find(
                (control) => control.name === 'lobby-rules-title'
              )?.text
          )
          .toBe('Lobby rules');
        const popup = await controls(page.mainFrame());
        expect(popup.find((control) => control.name === 'lobby-rules-title')?.text).toBe(
          'Lobby rules'
        );
        for (const [index, value] of [
          [0, 'Tonpuusen (East only)'],
          [1, '30,000'],
          [2, '35,000'],
          [14, '—'],
        ] as const)
          expect(popup.find((control) => control.name === `lobby-rule-value-${index}`)?.text).toBe(
            value
          );
        await page.screenshot({ path: info.outputPath(`event-rules-${screen}-${width}.png`) });
        await clickControl(page, page.mainFrame(), 'close');
        await expect
          .poll(async () =>
            (await controls(page.mainFrame())).some(
              (control) => control.name === 'lobby-chat' && control.visible
            )
          )
          .toBe(true);
      }
    }
  }
  expect(observed.errors).toEqual([]);
  expect(observed.connections).toEqual([]);
});

test('event list preview spaces twelve events evenly and scrolls long names into view', async ({
  page,
}, info) => {
  test.setTimeout(90000);
  const observed = errorsAndConnections(page);
  await page.goto(new URL('/screen-preview?embedded=1&screen=events', process.env.SKADI_URL).href);
  await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true', {
    timeout: 60000,
  });
  const frame = page.mainFrame();
  const rows = async () =>
    (await controls(frame)).filter((control) => /^event-\d+$/.test(control.name));
  for (const width of [1280, 640]) {
    await page.setViewportSize({ width, height: width === 1280 ? 800 : 420 });
    await page.evaluate(
      () =>
        new Promise<void>((resolve) => {
          requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
        })
    );
    const list = (await controls(frame)).find((control) => control.name === 'events-list')!;
    const scale = width / 1280;
    const initial = await controls(frame);
    const panel = initial.find((control) => control.name === 'events-panel')!;
    const heading = initial.find((control) => control.name === 'event-list-title')!;
    const player = initial.find((control) => control.name === 'player-nickname')!;
    const canvas = (await page.locator('.applicationCanvas').boundingBox())!;
    expect(panel.bounds.x - canvas.x).toBeCloseTo(16 * scale, 0);
    expect(panel.bounds.y - player.bounds.y - player.bounds.height).toBeCloseTo(16 * scale, 0);
    expect(heading.renderedText).toBe('Event lobbies');
    await page.mouse.move(
      list.bounds.x + list.bounds.width / 2,
      list.bounds.y + list.bounds.height / 2
    );
    await expect
      .poll(
        async () => {
          await page.mouse.wheel(0, -1000);
          return (await rows())[0]?.bounds.y ?? -Infinity;
        },
        { intervals: [50], timeout: 10000 }
      )
      .toBeGreaterThanOrEqual(list.bounds.y + 16 * scale - 1);
    const events = await rows();
    expect(events).toHaveLength(12);
    for (let index = 1; index < events.length; index++) {
      const previous = events[index - 1].bounds;
      const current = events[index].bounds;
      expect(current.y - previous.y - previous.height).toBeCloseTo(16 * scale, 0);
      expect(current.x).toBeCloseTo(previous.x, 0);
      expect(current.width).toBeCloseTo(previous.width, 0);
    }
    expect(events.at(-1)!.bounds.height).toBeGreaterThan(events[0].bounds.height);
    expect(events.at(-1)!.inViewport).toBe(false);
    await page.screenshot({ path: info.outputPath(`event-list-preview-top-${width}.png`) });
    await expect
      .poll(
        async () => {
          await page.mouse.wheel(0, 1000);
          const last = (await rows()).at(-1)!;
          return last.bounds.y + last.bounds.height;
        },
        { intervals: [50], timeout: 10000 }
      )
      .toBeLessThanOrEqual(list.bounds.y + list.bounds.height - 16 * scale + 1);
    const last = (await rows()).at(-1)!;
    expect(last.inViewport).toBe(true);
    expect(
      (await controls(frame)).find((control) => control.name === 'event-list-title')!.bounds
    ).toEqual(heading.bounds);
    await page.screenshot({ path: info.outputPath(`event-list-preview-bottom-${width}.png`) });
  }
  await clickControl(page, frame, 'event-32');
  await expect
    .poll(async () =>
      (await controls(frame)).some((control) => control.visible && control.name === 'lobby-chat')
    )
    .toBe(true);
  for (const width of [1280, 640]) {
    await page.setViewportSize({ width, height: width === 1280 ? 800 : 420 });
    await expect
      .poll(
        async () =>
          (await controls(frame)).find((control) => control.name === 'lobby-title')?.renderedText
      )
      .toMatch(/…$/);
    const current = await controls(frame);
    const title = current.find((control) => control.name === 'lobby-title')!;
    const chat = current.find((control) => control.name === 'lobby-chat')!;
    expect(title.renderedText!.split('\n')).toHaveLength(1);
    expect(title.renderedText!.length).toBeLessThan(title.text.length);
    expect(title.bounds.y + title.bounds.height).toBeLessThanOrEqual(chat.bounds.y);
    await page.screenshot({ path: info.outputPath(`long-lobby-header-${width}.png`) });
  }
  expect(observed.errors).toEqual([]);
  expect(observed.connections).toEqual([]);
});

test('preview Back follows the opened screen stack through nested menus', async ({
  page,
}, info) => {
  test.setTimeout(120000);
  const observed = errorsAndConnections(page);
  await page.goto(new URL('/screen-preview?embedded=1&screen=home', process.env.SKADI_URL).href);
  await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true', {
    timeout: 60000,
  });
  const frame = page.mainFrame();
  const shown = (name: string) =>
    expect
      .poll(async () =>
        (await controls(frame)).some((control) => control.visible && control.name === name)
      )
      .toBe(true);
  const historyLength = await page.evaluate(() => history.length);
  await clickControl(page, frame, 'common-lobby');
  await shown('practice');
  for (const [action, screen] of [
    ['characters-open', 'character-list'],
    ['player-nickname', 'profile-tab-games'],
  ]) {
    await clickControl(page, frame, action);
    await shown(screen);
    if (action === 'characters-open')
      expect(
        (await controls(frame)).some(
          (control) => control.name === 'game-settings' && control.visible
        )
      ).toBe(false);
    if (action === 'player-nickname') {
      const current = await controls(frame);
      const stars = current.find((control) => control.name === 'profile-rank-stars')!;
      const rank = current.find((control) => control.name === 'profile-rank')!;
      expect(stars.visible).toBe(true);
      expect(stars.label).toBe('Grandmaster');
      expect(rank.text).toBe('Rank: Grandmaster · 12,345 RP');
      expect(rank.bounds.x).toBeGreaterThan(stars.bounds.x + stars.bounds.width);
      await page.screenshot({ path: info.outputPath('gaming-profile-grandmaster.png') });
    }
    await clickControl(page, frame, 'menu-back');
    await shown('practice');
    await shown('game-settings');
  }
  await clickControl(page, frame, 'menu-back');
  await shown('common-lobby');
  await clickControl(page, frame, 'event-lobbies');
  await shown('event-21');
  await clickControl(page, frame, 'event-21');
  await shown('lobby-chat');
  for (const [action, screen] of [
    ['characters-open', 'character-list'],
    ['watch-games', 'watch-list-title'],
  ]) {
    await clickControl(page, frame, action);
    await shown(screen);
    await clickControl(page, frame, 'menu-back');
    await shown('lobby-chat');
  }
  await clickControl(page, frame, 'menu-back');
  await shown('event-21');
  await clickControl(page, frame, 'menu-back');
  await shown('common-lobby');
  expect(await page.evaluate(() => history.length)).toBe(historyLength);
  expect(observed.errors).toEqual([]);
  expect(observed.connections).toEqual([]);
});

test('event lobby Back opens the event list in the isolated preview', async ({ page }) => {
  test.setTimeout(90000);
  const observed = errorsAndConnections(page);
  await page.goto(
    new URL('/screen-preview?embedded=1&screen=event-lobby', process.env.SKADI_URL).href
  );
  await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true', {
    timeout: 60000,
  });
  const frame = page.mainFrame();
  const shown = (name: string) =>
    expect
      .poll(async () =>
        (await controls(frame)).some((control) => control.visible && control.name === name)
      )
      .toBe(true);
  const historyLength = await page.evaluate(() => history.length);
  await clickControl(page, frame, 'menu-back');
  await shown('event-22');
  await clickControl(page, frame, 'event-22');
  await shown('lobby-chat');
  await clickControl(page, frame, 'menu-back');
  await shown('event-21');
  await clickControl(page, frame, 'menu-back');
  await shown('common-lobby');
  expect(await page.evaluate(() => history.length)).toBe(historyLength);
  expect(observed.errors).toEqual([]);
  expect(observed.connections).toEqual([]);
});

test('registration action paints its icon for code accounts and guests', async ({ page }) => {
  test.setTimeout(90000);
  for (const screen of ['home-code', 'guest']) {
    await page.goto(
      new URL(`/screen-preview?embedded=1&screen=${screen}`, process.env.SKADI_URL).href
    );
    await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true', {
      timeout: 60000,
    });
    for (const width of [1280, 960]) {
      await page.setViewportSize({ width, height: 768 });
      await expect
        .poll(
          async () => {
            const icon = (await controls(page.mainFrame())).find(
              (control) => control.name === 'account-register-icon' && control.visible
            );
            if (!icon) return 0;
            const screenshot = await page.screenshot({ clip: icon.bounds, scale: 'css' });
            return page.evaluate(async (source) => {
              const image = new Image();
              image.src = 'data:image/png;base64,' + source;
              await image.decode();
              const canvas = document.createElement('canvas');
              canvas.width = image.width;
              canvas.height = image.height;
              const context = canvas.getContext('2d')!;
              context.drawImage(image, 0, 0);
              const { data } = context.getImageData(0, 0, image.width, image.height);
              let ink = 0;
              for (let offset = 0; offset < data.length; offset += 4)
                // Include antialiased strokes at smaller canvas scales, above the dark fill.
                if (data[offset] > 128 && data[offset + 1] > 128 && data[offset + 2] > 128) ink++;
              return ink;
            }, screenshot.toString('base64'));
          },
          { message: `${screen} registration icon at ${width}px` }
        )
        .toBeGreaterThan(10);
    }
  }
});

test('ticket pages show the invitation text and count in the icon’s bottom-right corner', async ({
  page,
}, info) => {
  const description =
    'You can fold the ticket and whisper a magic phrase to it, and something unusual will happen. Maybe, a new acquaintance will hear you calling and come to play with you.';
  await page.setViewportSize({ width: 844, height: 390 });
  for (const [screen, count] of [
    ['silver', '3'],
    ['gold', '1'],
  ] as const) {
    await page.goto(
      new URL('/screen-preview?embedded=1&screen=' + screen, process.env.SKADI_URL).href
    );
    await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
    const current = (await controls(page.mainFrame())).filter((control) => control.visible);
    expect(current.filter((control) => control.role === 'heading')).toHaveLength(1);
    expect(current.some((control) => control.text === description)).toBe(true);
    const icon = current.find((control) => control.name === 'ticket-large-icon')!.bounds;
    const counter = current.find((control) => control.name === 'ticket-count')!;
    expect(counter).toMatchObject({ text: count, role: 'text', inViewport: true });
    expect(counter.bounds.x).toBeGreaterThan(icon.x + icon.width / 2);
    expect(counter.bounds.y).toBeGreaterThan(icon.y + icon.height / 2);
    expect(counter.bounds.x + counter.bounds.width).toBeCloseTo(icon.x + icon.width, 0);
    expect(counter.bounds.y + counter.bounds.height).toBeCloseTo(icon.y + icon.height, 0);
    const caption = current.find((control) => control.name === 'ticket-buy-caption')!;
    const currency = current.find((control) => control.name === 'ticket-buy-currency')!;
    const price = current.find((control) => control.name === 'ticket-buy-price')!;
    expect(caption.text).toBe('Buy');
    expect(currency.source).toBeTruthy();
    expect(price.text).toBe(screen === 'silver' ? '12,000' : '18,000');
    expect(caption.bounds.x + caption.bounds.width).toBeLessThan(currency.bounds.x);
    expect(currency.bounds.x + currency.bounds.width).toBeLessThan(price.bounds.x);
    if (screen === 'silver')
      expect(current.find((control) => control.name === 'ticket-use')?.label).toBe('Fold ticket');
    const buy = current.find((control) => control.name === 'ticket-buy')!.bounds;
    const use = current.find((control) => control.name === 'ticket-use')!.bounds;
    const panel = current.find((control) => control.name === 'ticket-content')!.bounds;
    const scale = (await page.locator('.applicationCanvas').boundingBox())!.width / 1280;
    expect(buy.y).toBe(use.y);
    expect(buy.x + buy.width).toBeLessThan(use.x);
    expect(panel.height).toBeLessThan(350 * scale);
    expect(panel.y + panel.height - buy.y - buy.height).toBeLessThanOrEqual(19 * scale);
    expect(buy.x - panel.x).toBeCloseTo(panel.x + panel.width - use.x - use.width, 0);
    await page.screenshot({ path: info.outputPath(screen + '-ticket-count.png') });
  }
});

test('ticket, team and wishing crystal screens omit the settings button', async ({ page }) => {
  test.setTimeout(120000);
  const observed = errorsAndConnections(page);
  await page.goto(new URL('/screen-preview?screen=silver', process.env.SKADI_URL).href);
  for (const screen of [
    'silver',
    'gold',
    'characters',
    'characters-locked',
    'reward-character',
    'reward-gems',
    'challenge-offer',
    'shop-sticks',
    'shop-backs',
    'shop-backgrounds',
    'shop-surfaces',
  ]) {
    const frame = await selectScreen(page, screen);
    expect(
      (await controls(frame)).some(
        (control) => control.name === 'game-settings' && control.visible
      ),
      screen
    ).toBe(false);
  }
  const home = await selectScreen(page, 'home');
  expect(
    (await controls(home)).some((control) => control.name === 'game-settings' && control.visible)
  ).toBe(true);
  expect(observed.errors).toEqual([]);
  expect(observed.connections).toEqual([]);
});

test('shop tabs fill their content area without footer explanations', async ({ page }, info) => {
  test.setTimeout(60_000);
  for (const screen of ['shop-sticks', 'shop-backs', 'shop-backgrounds', 'shop-surfaces']) {
    await page.goto(
      new URL(`/screen-preview?embedded=1&screen=${screen}`, process.env.SKADI_URL).href
    );
    await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true', {
      timeout: 60000,
    });
    await expect
      .poll(async () =>
        (await controls(page.mainFrame())).some(
          (control) => control.visible && control.name.startsWith('shop-view-')
        )
      )
      .toBe(true);
    for (const width of [1440, 960]) {
      await page.setViewportSize({ width, height: 900 });
      await expect
        .poll(async () => {
          const rendered = (await controls(page.mainFrame())).filter((control) => control.visible);
          const body = rendered.find((control) => control.name.startsWith('shop-page-'))!;
          const list = rendered.find((control) => control.name.startsWith('shop-list-'))!;
          return Math.abs(list.bounds.y + list.bounds.height - body.bounds.y - body.bounds.height);
        })
        .toBeLessThan(2);
      if (screen === 'shop-backgrounds') {
        await expect
          .poll(
            async () =>
              (await controls(page.mainFrame())).find(
                (control) => control.name === 'shop-background-preview'
              )?.alpha ?? 0
          )
          .toBe(1);
      }
      const rendered = (await controls(page.mainFrame())).filter((control) => control.visible);
      const itemPreviews = rendered.filter((control) => control.name.startsWith('shop-view-'));
      expect(
        itemPreviews.every(
          (control) => control.role === (screen === 'shop-backgrounds' ? 'button' : 'img')
        )
      ).toBe(true);
      if (screen === 'shop-surfaces' || screen === 'shop-backgrounds') {
        for (const preview of itemPreviews) {
          const texture = rendered.find(
            (control) => control.name === preview.name.replace('shop-view-', 'shop-image-')
          )!;
          expect(Math.abs(texture.bounds.x - preview.bounds.x)).toBeLessThan(2);
          expect(Math.abs(texture.bounds.y - preview.bounds.y)).toBeLessThan(2);
          expect(
            Math.abs(
              texture.bounds.x + texture.bounds.width - preview.bounds.x - preview.bounds.width
            )
          ).toBeLessThan(2);
          expect(
            Math.abs(
              texture.bounds.y + texture.bounds.height - preview.bounds.y - preview.bounds.height
            )
          ).toBeLessThan(2);
        }
      }
      const canvas = (await page.locator('.applicationCanvas').boundingBox())!;
      const scale = canvas.width / 1280;
      const actions = rendered.filter(
        (control) => control.role === 'button' && /^shop-(buy|select)-/.test(control.name)
      );
      expect(actions.length).toBeGreaterThan(0);
      for (const action of actions) {
        const id = action.name.replace(/^shop-(buy|select)-/, '');
        const item = rendered.find((control) => control.name === 'shop-view-' + id)!;
        expect(action.text).toBe('');
        const buying = action.name.startsWith('shop-buy-');
        expect(Math.abs(action.bounds.width - (buying ? 72 : 48) * scale)).toBeLessThan(2);
        expect(Math.abs(action.bounds.height - 48 * scale)).toBeLessThan(2);
        expect(Math.abs(action.bounds.y - item.bounds.y - 4 * scale)).toBeLessThan(2);
        expect(
          Math.abs(
            item.bounds.x + item.bounds.width - action.bounds.x - action.bounds.width - 4 * scale
          )
        ).toBeLessThan(2);
        if (buying) {
          expect(rendered.some((control) => control.name === action.name + '-currency')).toBe(true);
          expect(rendered.find((control) => control.name === action.name + '-label')?.text).toBe(
            '×5'
          );
        }
      }
      expect(rendered.map((control) => control.text).join('\n')).not.toMatch(
        /Other players see your selected riichi stick|Select several backgrounds to shuffle|Table surfaces change only your view/
      );
      if (screen === 'shop-backgrounds') {
        const body = rendered.find((control) => control.name.startsWith('shop-page-'))!;
        const preview = rendered.find((control) => control.name === 'shop-background-preview')!;
        const caption = rendered.find((control) => control.name === 'shop-background-name')!;
        expect(
          Math.abs(caption.bounds.y + caption.bounds.height - body.bounds.y - body.bounds.height)
        ).toBeLessThan(2);
        expect(
          Math.abs(
            caption.bounds.y - preview.bounds.y - preview.bounds.height - (8 * canvas.width) / 1280
          )
        ).toBeLessThan(2);
      } else {
        await page.evaluate(() => window.__skadiUi.frame());
        const preview = (await controls(page.mainFrame())).find(
          (control) => control.name === itemPreviews[0].name
        )!;
        const point = {
          x: preview.bounds.x + preview.bounds.width / 2,
          y: preview.bounds.y + preview.bounds.height / 2,
        };
        await page.mouse.move(point.x, point.y);
        await expect(page.locator('.applicationCanvas')).not.toHaveCSS('cursor', 'pointer');
        await page.mouse.click(point.x, point.y);
        await page.evaluate(() => window.__skadiUi.frame());
        const afterClick = (await controls(page.mainFrame())).find(
          (control) => control.name === preview.name
        )!;
        expect(afterClick.id).toBe(preview.id);
      }
      await page.screenshot({ path: info.outputPath(`${screen}-${width}.png`) });
    }
  }
});

test('Magic tools show coin prices and update ticket, coin and crystal badges', async ({
  page,
}, info) => {
  await page.addInitScript(() => {
    const paints: Array<{ source: string; width: number; ratio: number }> = [];
    Object.assign(window, { ticketPaints: paints });
    const draw = CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage = function (image, ...coordinates: number[]) {
      const source = (image as HTMLImageElement).src;
      if (typeof source === 'string') {
        paints.push({
          source,
          width: coordinates.at(-2)!,
          ratio: coordinates.at(-2)! / coordinates.at(-1)!,
        });
      }
      return Reflect.apply(draw, this, [image, ...coordinates]);
    };
  });
  await page.goto(
    new URL('/screen-preview?embedded=1&screen=shop-magic-tools', process.env.SKADI_URL).href
  );
  await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true', {
    timeout: 60000,
  });
  const frame = page.mainFrame();
  for (const width of [1440, 960]) {
    await page.setViewportSize({ width, height: 900 });
    await page.evaluate(() => window.__skadiUi.frame());
    const current = (await controls(frame)).filter((control) => control.visible);
    const scale = (await frame.locator('.applicationCanvas').boundingBox())!.width / 1280;
    expect(current.filter((control) => control.role === 'tab')).toHaveLength(5);
    for (const [id, price] of [
      ['silverTicket', '×12,000'],
      ['goldTicket', '×18,000'],
      ['crystal', '×3,000'],
    ]) {
      expect(
        current.find((control) => control.name === 'shop-tool-buy-' + id + '-label')?.text
      ).toBe(price);
      expect(current.some((control) => control.name === 'shop-tool-buy-' + id + '-currency')).toBe(
        true
      );
    }
    const badges = ['ticket-SILVER', 'ticket-GOLD', 'coin-count', 'gem-count'].map((name) =>
      current.find((control) => control.name === name)!
    );
    for (const badge of badges) expect(badge.bounds.height).toBeCloseTo(72 * scale, 0);
    expect(Math.abs(badges[3].bounds.width - 72 * scale)).toBeLessThan(2);
    for (let index = 1; index < badges.length; index++)
      expect(
        Math.abs(
          badges[index].bounds.x -
            badges[index - 1].bounds.x -
            badges[index - 1].bounds.width -
            12 * scale
        )
      ).toBeLessThan(2);
    expect(current.map((control) => control.text).join(' ')).not.toContain('Available:');
    expect(current.some((control) => control.name.startsWith('shop-tool-count-'))).toBe(false);
    const paints = await page.evaluate(() =>
      (
        window as unknown as {
          ticketPaints: Array<{ source: string; width: number; ratio: number }>;
        }
      ).ticketPaints.splice(0)
    );
    for (const id of ['silverTicket', 'goldTicket']) {
      const source = current.find((control) => control.name === 'shop-tool-image-' + id)?.source;
      expect(source).toBeTruthy();
      const icons = paints.filter((paint) => paint.source === source);
      // Check the real Canvas draws: header icons are 30 px wide, shop icons 96 px wide.
      expect(icons.length).toBeGreaterThanOrEqual(2);
      expect(new Set(icons.map((icon) => icon.width)).size).toBeGreaterThanOrEqual(2);
      for (const icon of icons) expect(icon.ratio).toBeCloseTo(192 / 128, 5);
    }
    await page.screenshot({ path: info.outputPath(`magic-tools-${width}.png`) });
  }
  await clickControl(page, frame, 'shop-tool-buy-crystal');
  await expect
    .poll(
      async () =>
        (await controls(frame)).find((control) => control.name === 'coin-count-label')?.text
    )
    .toBe('15,345');
  expect((await controls(frame)).find((control) => control.name === 'gem-count-label')?.text).toBe(
    '13'
  );
  await clickControl(page, frame, 'shop-tool-buy-silverTicket');
  await expect
    .poll(
      async () =>
        (await controls(frame)).find((control) => control.name === 'ticket-SILVER-label')?.text
    )
    .toBe('4');
  expect((await controls(frame)).find((control) => control.name === 'coin-count-label')?.text).toBe(
    '3,345'
  );
  expect(
    (await controls(frame)).find((control) => control.name === 'shop-tool-buy-goldTicket')?.enabled
  ).toBe(false);
});

test('challenge screens show the introduction title only for a new offer', async ({
  page,
}, info) => {
  test.setTimeout(90000);
  await page.setViewportSize({ width: 844, height: 390 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const request = 'You’ve invited me to sit down. How delightful. How very unwise.';
  const passed =
    'I was still plotting my comeback when they put up the scores! Got room for a captain?';
  const farewell = 'Wave if you pass the Moon Gate. I’ll see you.';
  const winConditions: Record<string, string> = {
    offer:
      "Finish a tonpuusen game with more points than your new acquaintance, and they will join your team. The AI players' scores don't matter. Declining or forfeiting ends the challenge.",
    resume:
      'Finish the full East-only game with more points than the visitor to recruit them. Winning one hand is not enough.',
  };
  const leavingRules =
    'Declining or forfeiting ends this invitation. Closing all game windows pauses the game; you can resume while the invitation remains active.';
  for (const [screen, portrait, speech, actions] of [
    ['offer', 'male3', request, ['Play challenge', 'Decline']],
    ['resume', 'male3', request, ['Resume challenge']],
    ['won', 'female8', passed, ['Go to team']],
    ['lost', 'female6', farewell, ['Go back']],
    ['declined', 'female6', farewell, ['Go back']],
  ] as const) {
    const url = new URL('/screen-preview?embedded=1', process.env.SKADI_URL);
    url.searchParams.set('screen', 'challenge-' + screen);
    url.searchParams.set('portrait', portrait);
    await page.goto(url.href);
    await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
    const current = (await controls(page.mainFrame())).filter((control) => control.visible);
    const dialogue = current.find((control) => control.name === 'challenge-speech')!;
    expect(dialogue).toMatchObject({ text: speech, inViewport: true });
    const winCondition = winConditions[screen];
    expect(current.find((control) => control.name === 'challenge-win-condition')).toEqual(
      winCondition ? expect.objectContaining({ text: winCondition, inViewport: true }) : undefined
    );
    expect(current.find((control) => control.name === 'challenge-leaving-rules')).toEqual(
      screen === 'resume'
        ? expect.objectContaining({ text: leavingRules, inViewport: true })
        : undefined
    );
    const headings = current.filter((control) => control.role === 'heading');
    expect(headings.map((control) => control.text)).toEqual(
      screen === 'offer' ? ['New acquaintance!'] : []
    );
    if (screen === 'offer') {
      expect(headings[0].inViewport).toBe(true);
      expect(headings[0].bounds.y + headings[0].bounds.height).toBeLessThan(dialogue.bounds.y);
    }
    const artwork = await page.evaluate(() => window.__skadiUi.controls());
    const visitor = artwork.find((control) => control.name === 'menu-portrait')!;
    expect(visitor).toMatchObject({
      alpha: 1,
      metadata: { characterId: portrait, mirrored: true, duration: 400 },
    });
    const canvas = (await page.locator('.applicationCanvas').boundingBox())!;
    const headSize = visitor.bounds.width / visitor.metadata!.widthPerHead!;
    expect(headSize).toBeCloseTo(canvas.height * 0.19 * 1.25, 0);
    expect(visitor.bounds.x + headSize * visitor.metadata!.headCenter!).toBeCloseTo(
      canvas.x + canvas.width * 0.25,
      0
    );
    expect(artwork.some((control) => ['reward-art', 'reward-glow'].includes(control.name))).toBe(
      false
    );
    const buttons = current.filter((control) => control.role === 'button');
    expect(buttons.map((button) => button.label)).toEqual(actions);
    expect(dialogue.bounds.y + dialogue.bounds.height).toBeLessThan(buttons[0].bounds.y);
    expect(current.filter((control) => control.text).map((control) => control.text)).toEqual([
      ...(screen === 'offer' ? ['New acquaintance!'] : []),
      speech,
      ...(winCondition ? [winCondition] : []),
      ...(screen === 'resume' ? [leavingRules] : []),
      ...actions,
    ]);
    await page.screenshot({ path: info.outputPath('challenge-' + screen + '.png') });
    if (screen === 'won' || screen === 'lost' || screen === 'declined') {
      const selectedBefore = await page.evaluate(() => window.__skadiUi.state().selected);
      expect(selectedBefore).not.toBe(portrait);
      await canvasUi(page).getByRole('button', { name: actions[0], exact: true }).click();
      if (screen !== 'won') {
        const quantity = screen === 'lost' ? 5 : 2;
        await expect
          .poll(() =>
            canvasUi(page)
              .getByRole('status', { name: 'Wishing crystals: ' + quantity, exact: true })
              .textContent()
          )
          .toBe(String(quantity));
        await canvasUi(page).getByRole('button', { name: 'Go back', exact: true }).click();
      }
      await expect
        .poll(() => page.evaluate(() => window.__skadiUi.state().screen))
        .toBe(screen === 'won' ? 'characters' : 'home');
      if (screen === 'won')
        await expect
          .poll(() => page.evaluate(() => window.__skadiUi.state().viewed))
          .toBe(portrait);
      await expect
        .poll(() =>
          page.evaluate(
            () =>
              window.__skadiUi.controls().find((control) => control.name === 'menu-portrait')
                ?.metadata?.characterId
          )
        )
        .toBe(screen === 'won' ? portrait : selectedBefore);
      expect(await page.evaluate(() => window.__skadiUi.state().selected)).toBe(selectedBefore);
    }
  }
});

test('every menu, authentication, reward and status preview renders without backend authentication', async ({
  page,
}, testInfo) => {
  test.setTimeout(300000);
  const observed = errorsAndConnections(page);
  await page.goto(process.env.SKADI_URL! + '/screen-preview');
  await expect(page.getByLabel('Screen', { exact: true })).toBeVisible();
  const screens = await page
    .getByLabel('Screen', { exact: true })
    .locator('option')
    .evaluateAll((options) => options.map((option) => (option as HTMLOptionElement).value));
  const menuScreens = screens.filter(
    (id) =>
      !id.startsWith('game-') &&
      ![
        'replay-table',
        'replay-rounds',
        'replay-dead-wall',
        'replay-results',
        'watch-table',
      ].includes(id)
  );
  expect(menuScreens.length).toBeGreaterThan(35);
  for (const id of menuScreens)
    await test.step(id, async () => {
      const frame = await selectScreen(page, id);
      if (id === 'html-loading')
        await expect(frame.locator('#skadi-bootstrap .spinner')).toBeVisible();
      else
        await expect
          .poll(async () => (await controls(frame)).filter((control) => control.visible).length)
          .toBeGreaterThan(0);
      if (['login', 'login-code', 'login-error', 'register'].includes(id))
        await expect(
          frame.frameLocator('.skadiLoginPanel iframe').locator('.embeddedAuth-panel')
        ).toBeVisible();
      const required: Record<string, string> = {
        'canvas-loading': 'loading-progress',
        settings: 'game-settings-screen',
        outfit: 'portrait-viewer-art',
        profile: 'profile-page-games',
        achievements: 'profile-page-achievements',
        'profile-history': 'profile-page-game-history',
        'profile-loading': 'profile-loading',
        'profile-error': 'profile-retry',
        'replay-loading': 'status-loading-title',
        'watch-list': 'watch-players-00000000-0000-4000-8000-000000000000',
        'menu-error': 'lobby-error',
      };
      if (required[id])
        await expect
          .poll(async () =>
            (await controls(frame)).some(
              (control) => control.visible && control.name === required[id]
            )
          )
          .toBe(true);
      const statuses: Record<string, string> = {
        'replay-loading': 'Loading replay…',
        'replay-error': 'Unable to load replay. Check the URL and cross-origin access.',
        'watch-connecting': 'Connecting to broadcast…',
        'watch-waiting': 'Starting in 00:42',
        'watch-ended': 'Game already ended',
        'watch-interrupted': 'Game interrupted',
        'watch-unavailable': 'Game unavailable',
        'watch-empty': 'No ongoing games',
      };
      if (statuses[id]) {
        await expect
          .poll(async () =>
            (await controls(frame)).some(
              (control) => control.visible && control.text === statuses[id]
            )
          )
          .toBe(true);
        expect((await controls(frame)).some((control) => control.name === 'home-choices')).toBe(
          false
        );
      }
      if (id.startsWith('watch-') && id !== 'watch-list' && id !== 'watch-empty') {
        const current = await controls(frame);
        expect(current.some((control) => control.label === 'Exit watch' && control.visible)).toBe(
          true
        );
        expect(current.some((control) => control.label === 'Retry' && control.visible)).toBe(
          id !== 'watch-waiting'
        );
      }
      if (id === 'profile-loading' || id === 'profile-error') {
        expect((await controls(frame)).some((control) => control.name === 'profile-scope')).toBe(
          false
        );
        expect((await controls(frame)).some((control) => control.name === 'profile-loading')).toBe(
          id === 'profile-loading'
        );
      }
      if (id === 'achievements') {
        const current = await controls(frame);
        expect(current.some((control) => control.name === 'profile-played-1-name')).toBe(true);
        expect(
          current.some(
            (control) =>
              control.name === 'profile-played-100-progress' && control.text === '48 / 100'
          )
        ).toBe(true);
      }
      if (id === 'profile-history') {
        await expect
          .poll(
            async () => (await controls(frame)).filter((control) => control.role === 'row').length
          )
          .toBe(16);
        const current = await controls(frame);
        for (const text of ['Player 2', 'Player 3', 'Player 4', '35,600', '16,400'])
          expect(current.some((control) => control.visible && control.text === text)).toBe(true);
      }
      if (
        [
          'settings',
          'outfit',
          'achievements',
          'profile-error',
          'profile-history',
          'replay-error',
          'watch-waiting',
        ].includes(id)
      )
        await page.screenshot({ path: testInfo.outputPath(`${id}.png`) });
      if (id === 'challenge-offer')
        await page.screenshot({ path: testInfo.outputPath(`${id}.png`) });
    });
  expect(observed.errors).toEqual([]);
  expect(observed.connections).toEqual([]);
});

test('preview links and replay exit stay local without adding browser history entries', async ({
  page,
}, info) => {
  test.setTimeout(120000);
  const observed = errorsAndConnections(page);
  await page.goto(
    new URL('/screen-preview?embedded=1&screen=home-code', process.env.SKADI_URL).href
  );
  await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true', {
    timeout: 60000,
  });
  await clickControl(page, page.mainFrame(), 'account-register');
  expect(new URL(page.url()).pathname).toBe('/screen-preview');
  expect(page.context().pages()).toHaveLength(1);
  await page.goto(new URL('/screen-preview', process.env.SKADI_URL).href);
  await selectScreen(page, 'home');
  const historyLength = await page.evaluate(() => history.length);
  const failedLobby = await selectScreen(page, 'menu-error');
  await expect
    .poll(async () =>
      (await controls(failedLobby)).some(
        (control) => control.visible && control.name === 'lobby-error'
      )
    )
    .toBe(true);
  const failedControls = await controls(failedLobby);
  expect(failedControls.find((control) => control.name === 'lobby-error-panel')?.visible).toBe(
    true
  );
  for (const name of [
    'lobby-panel',
    'lobby-chat',
    'send-message',
    'watch-games',
    'practice',
    'join-match',
    'tournament-ready',
    'tournament-table-panel',
  ])
    expect(failedControls.some((control) => control.name === name && control.visible)).toBe(false);
  await page.screenshot({ path: info.outputPath('lobby-error.png') });
  const lobby = await selectScreen(page, 'lobby');
  const lobbyControls = await controls(lobby);
  expect(lobbyControls.find((control) => control.name === 'lobby-choices')?.visible).toBe(true);
  expect(lobbyControls.some((control) => control.name === 'lobby-error-panel')).toBe(false);
  const replay = await selectScreen(page, 'replay-table');
  await clickControl(page, replay, 'replay-exit');
  await expect(page.getByLabel('Screen', { exact: true })).toHaveValue('home');
  await expect(page.locator('output')).toContainText('Ready', { timeout: 60000 });
  const watch = await selectScreen(page, 'watch-list');
  await page.screenshot({ path: info.outputPath('watch-list.png') });
  await clickControl(page, watch, 'watch-open-00000000-0000-4000-8000-000000000000');
  await expect(page.getByLabel('Screen', { exact: true })).toHaveValue('watch-table');
  await expect(page.locator('output')).toContainText('Ready', { timeout: 60000 });
  const historyFrame = await selectScreen(page, 'profile-history');
  await clickControl(page, historyFrame, 'profile-replay-00000000-0000-4000-8000-000000000000');
  await expect(page.getByLabel('Screen', { exact: true })).toHaveValue('replay-table');
  await expect(page.locator('output')).toContainText('Ready', { timeout: 60000 });
  expect(await page.evaluate(() => history.length)).toBe(historyLength);
  expect(page.context().pages()).toHaveLength(1);
  expect(observed.errors).toEqual([]);
  expect(observed.connections).toEqual([]);
});

test('table actions close the side popups and the sticker icon stays centered', async ({
  page,
}, info) => {
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 1280, height: 768 });
  await page.goto(
    new URL('/screen-preview?embedded=1&screen=game-table', process.env.SKADI_URL).href
  );
  await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true', {
    timeout: 30_000,
  });
  const ui = canvasUi(page);
  const stickers = ui.getByRole('button', { name: 'Stickers', exact: true });
  const expand = ui.getByRole('button', { name: 'Expand automatic play controls', exact: true });
  const checkTab = async (right: number) => {
    await expect.poll(async () => (await stickers.boundingBox()).x).toBe(right - 48);
    const tab = await stickers.boundingBox();
    const icon = (await ui.all()).find((item) => item.name === 'sticker-toggle-icon')!.bounds;
    expect(tab.x + tab.width).toBe(right);
    expect(icon.x + icon.width / 2).toBe(tab.x + tab.width / 2);
    expect(icon.y + icon.height / 2).toBe(tab.y + tab.height / 2);
  };
  await checkTab(1280);
  await page.screenshot({ path: info.outputPath('game-popups.png') });
  await expand.click();
  await stickers.click();
  await checkTab(
    1280 - (await ui.all()).find((item) => item.name === 'sticker-picker-list')!.bounds.width
  );
  await page.screenshot({ path: info.outputPath('game-popups-expanded.png') });
  await clickSceneTile(page, 4);
  await expect.poll(() => expand.isVisible()).toBe(true);
  await checkTab(1280);
  await expand.click();
  await stickers.click();
  await checkTab(
    1280 - (await ui.all()).find((item) => item.name === 'sticker-picker-list')!.bounds.width
  );
  await page.evaluate(() => {
    window.__skadiSceneTest.offerMelds(true);
    return window.__skadiSceneTest.whenIdle();
  });
  expect(await stickers.getAttribute('aria-expanded')).toBe('true');
  expect(await expand.isVisible()).toBe(false);
  await ui.getByRole('button', { name: 'Pass', exact: true }).click();
  await expect.poll(() => expand.isVisible()).toBe(true);
  await checkTab(1280);
  await stickers.click();
  await checkTab(
    1280 - (await ui.all()).find((item) => item.name === 'sticker-picker-list')!.bounds.width
  );
  await ui
    .getByRole('button', { name: /^Send sticker:/ })
    .first()
    .click();
  await checkTab(1280);
  await expect.poll(() => ui.getByRole('button', { name: /^Send sticker:/ }).count()).toBe(0);
});

test('every game, replay and watch overlay uses the real renderer with sample data', async ({
  page,
}, testInfo) => {
  test.setTimeout(300000);
  const observed = errorsAndConnections(page);
  await page.goto(process.env.SKADI_URL! + '/screen-preview');
  await expect(page.getByLabel('Screen', { exact: true })).toBeVisible();
  const screens = await page
    .getByLabel('Screen', { exact: true })
    .locator('option')
    .evaluateAll((options) => options.map((option) => (option as HTMLOptionElement).value));
  const gameScreens = screens.filter(
    (id) =>
      id.startsWith('game-') ||
      [
        'replay-table',
        'replay-rounds',
        'replay-dead-wall',
        'replay-results',
        'watch-table',
      ].includes(id)
  );
  expect(gameScreens.length).toBeGreaterThan(25);
  for (const id of gameScreens)
    await test.step(id, async () => {
      const frame = await selectScreen(page, id);
      await expect
        .poll(async () => (await controls(frame)).filter((control) => control.visible).length)
        .toBeGreaterThan(0);
      if (
        [
          'game-ron',
          'game-tsumo',
          'game-multiple-ron',
          'game-draw',
          'game-abort',
          'game-dead-wall',
          'replay-results',
        ].includes(id)
      ) {
        await expect
          .poll(
            async () =>
              (await controls(frame)).some(
                (control) => control.visible && control.name === 'round-results-title'
              ),
            { timeout: 15000 }
          )
          .toBe(true);
      }
      if (id === 'game-greeting')
        expect(
          (await controls(frame)).some(
            (control) => control.visible && control.label === 'Ready to play'
          )
        ).toBe(true);
      if (id === 'game-waiting') {
        await expect
          .poll(() => frame.evaluate(() => window.__skadiSceneTest.readyResponses()))
          .toBe(1);
        await expect
          .poll(
            async () => (await frame.evaluate(() => window.__skadiSceneTest.greeting())).visible
          )
          .toBe(false);
        expect(
          (await controls(frame)).some(
            (control) => control.visible && control.label === 'Ready to play'
          )
        ).toBe(false);
      }
      if (id === 'game-ron' || id === 'replay-rounds' || id === 'game-challenge')
        await page.screenshot({ path: testInfo.outputPath(`${id}.png`) });
    });
  expect(observed.errors).toEqual([]);
  expect(observed.connections).toEqual([]);
});

test('the gallery remembers selections, replays animations and sends stickers locally', async ({
  page,
}, testInfo) => {
  test.setTimeout(120000);
  const observed = errorsAndConnections(page);
  await page.goto(process.env.SKADI_URL! + '/screen-preview');
  await selectScreen(page, 'outfit');
  await page.getByLabel('Portrait', { exact: true }).selectOption('female14_bond');
  await expect(page.locator('output')).toContainText('Ready', { timeout: 60000 });
  await page.reload();
  await expect(page.getByLabel('Screen', { exact: true })).toHaveValue('outfit');
  await expect(page.getByLabel('Portrait', { exact: true })).toHaveValue('female14_bond');
  await page.getByLabel('Portrait', { exact: true }).selectOption('female7');
  const frame = await selectScreen(page, 'game-stickers');
  await expect
    .poll(
      async () =>
        (await controls(frame)).filter(
          (control) => control.visible && control.name.startsWith('sticker-')
        ).length
    )
    .toBeGreaterThan(1);
  // Send through the picker after preparation instead of racing the short-lived
  // startup sample while cold portraits are still loading.
  const sticker = (await controls(frame)).find(
    (control) => control.visible && control.label.startsWith('Send sticker:')
  )!;
  expect(sticker).toBeTruthy();
  await clickControl(page, frame, sticker.name);
  await expect
    .poll(async () => (await controls(frame)).find((c) => c.name === 'stickers')?.expanded)
    .toBe(false);
  await expect
    .poll(async () =>
      (await controls(frame)).some(
        (control) => control.name === 'player-sticker-101' && control.visible
      )
    )
    .toBe(true);
  await expect
    .poll(async () =>
      (await controls(frame)).some(
        (control) => control.name === 'player-sticker-101' && control.visible
      )
    )
    .toBe(false);
  await clickControl(page, frame, 'stickers');
  await clickControl(page, frame, sticker.name);
  await expect
    .poll(async () =>
      (await controls(frame)).some(
        (control) => control.name === 'player-sticker-101' && control.visible
      )
    )
    .toBe(true);
  await page.screenshot({ path: testInfo.outputPath('sticker-picker.png') });
  const declaration = await selectScreen(page, 'game-declarations');
  await expect(page.getByLabel('Declaration', { exact: true })).toBeVisible();
  const cutIns = () => declaration.evaluate(() => window.__skadiSceneTest.announcementFrames());
  await expect
    .poll(async () => (await cutIns()).some((sample) => sample.actors.length === 4))
    .toBe(true);
  await page.screenshot({ path: testInfo.outputPath('declarations.png') });
  await expect.poll(async () => (await cutIns()).at(-1)?.actors.length).toBe(0);
  expect(
    (await cutIns()).some((sample) => sample.alpha.some((alpha) => alpha > 0 && alpha < 1))
  ).toBe(true);
  await page.getByRole('button', { name: 'Replay animation', exact: true }).click();
  await expect(page.locator('output')).toContainText('Ready', { timeout: 60000 });
  await expect
    .poll(async () => (await cutIns()).some((sample) => sample.actors.length === 4))
    .toBe(true);
  expect(observed.errors).toEqual([]);
  expect(observed.connections).toEqual([]);
});
