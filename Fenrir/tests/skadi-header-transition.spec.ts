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
import { type Page } from '@playwright/test';
import { canvasUi, expect } from './utils/skadi-canvas';
import { clickInterface, interfaceControls, interfaceScreen } from './utils/skadi-interface';
import { pauseSkadiTime } from './utils/skadi-clock';

type HeaderSample = {
  time: number;
  phase: string;
  player?: { x: number; alpha: number };
  back?: { alpha: number; enabled: boolean };
  coins?: { alpha: number };
  settings?: { x: number };
  corner?: { y: number; alpha: number; enabled: boolean };
};
type Recording = { done: boolean; samples: HeaderSample[] };

async function home(page: Page) {
  await page.setViewportSize({ width: 1280, height: 768 });
  await page.goto(new URL('/screen-preview?embedded=1&screen=home', process.env.SKADI_URL).href);
  await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true', {
    timeout: 60000,
  });
  await interfaceScreen(page, 'home');
}

test('ticket and crystal controls show complete counts in bottom-right badges', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(new URL('/screen-preview?embedded=1&screen=home', process.env.SKADI_URL).href);
  await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
  for (const width of [1280, 640]) {
    await page.setViewportSize({ width, height: width === 1280 ? 800 : 420 });
    for (const amount of [0, 12, 123456]) {
      await page.locator('.applicationCanvas').evaluate((element, value) => {
        const canvas = element as HTMLCanvasElement & {
          skadiState(): { account: { silverTickets: number; goldTickets: number }; gems: number };
          skadiApply(state: object): void;
        };
        const state = canvas.skadiState();
        state.account.silverTickets = value;
        state.account.goldTickets = value;
        state.gems = value;
        canvas.skadiApply(state);
      }, amount);
      const value = new Intl.NumberFormat('en').format(amount);
      await expect
        .poll(async () => {
          const current = await interfaceControls(page);
          return ['ticket-SILVER', 'ticket-GOLD', 'gem-count'].every(
            (name) => current.find((c) => c.name === name + '-label')?.text === value
          );
        })
        .toBe(true);
      const current = await interfaceControls(page);
      for (const [name, iconName] of [
        ['ticket-SILVER', 'ticket-icon-SILVER'],
        ['ticket-GOLD', 'ticket-icon-GOLD'],
        ['gem-count', 'gem-icon'],
      ]) {
        const button = current.find((c) => c.name === name)!.bounds;
        const icon = current.find((c) => c.name === iconName)!.bounds;
        const counter = current.find((c) => c.name === name + '-label')!;
        const badge = counter.bounds;
        expect(counter.fontSize).toBeGreaterThanOrEqual(18);
        const scale = button.height / 72;
        expect(Math.abs(button.width - button.height)).toBeLessThan(2);
        expect(Math.abs(icon.x + icon.width / 2 - button.x - button.width / 2)).toBeLessThan(2);
        expect(Math.abs(icon.y + icon.height / 2 - button.y - button.height / 2)).toBeLessThan(2);
        expect(badge.y).toBeGreaterThan(button.y + button.height / 2);
        expect(Math.abs(button.x + button.width - badge.x - badge.width - 2 * scale)).toBeLessThan(
          2
        );
        expect(
          Math.abs(button.y + button.height - badge.y - badge.height - 2 * scale)
        ).toBeLessThan(2);
        expect(badge.x).toBeGreaterThan(button.x);
      }
    }
    await page.screenshot({ path: test.info().outputPath(`inventory-count-badges-${width}.png`) });
  }
});

test('menu headers fade out, move shared controls, then fade in new controls in sequence', async ({
  page,
}, info) => {
  await page.clock.install();
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await home(page);
  await pauseSkadiTime(page);
  const initial = await interfaceControls(page);
  expect(initial.find((control) => control.name === 'player-nickname')!.bounds.x).toBe(18);
  await page.evaluate(() => {
    const recording: Recording = { done: false, samples: [] };
    (window as unknown as { __menuHeaderTrace: Recording }).__menuHeaderTrace = recording;
    let started: number | undefined;
    const capture = () => {
      const phase = window.__skadiUi.state().headerPhase ?? 'idle';
      if (phase !== 'idle' && started === undefined) started = performance.now();
      if (started !== undefined) {
        const controls = window.__skadiUi.controls();
        const player = controls.find((control) => control.name === 'player-nickname');
        const back = controls.find((control) => control.name === 'menu-back');
        const coins = controls.find((control) => control.name === 'coin-count');
        const settings = controls.find((control) => control.name === 'game-settings');
        const corner = controls.find((control) => control.name === 'characters-open');
        recording.samples.push({
          time: performance.now() - started,
          phase,
          player: player && { x: player.bounds.x, alpha: player.alpha },
          back: back && { alpha: back.alpha, enabled: back.enabled },
          coins: coins && { alpha: coins.alpha },
          settings: settings && { x: settings.bounds.x },
          corner: corner && { y: corner.bounds.y, alpha: corner.alpha, enabled: corner.enabled },
        });
        if (phase === 'idle') {
          recording.done = true;
          return;
        }
      }
      requestAnimationFrame(capture);
    };
    requestAnimationFrame(capture);
  });
  await clickInterface(page, 'player-nickname');
  await expect
    .poll(
      async () => {
        await page.clock.runFor(16);
        return page.evaluate(
          () =>
            (window as unknown as { __menuHeaderTrace: Recording }).__menuHeaderTrace.samples
              .length > 0
        );
      },
      { intervals: [0] }
    )
    .toBe(true);
  await page.clock.runFor(450);
  await expect
    .poll(() =>
      page.evaluate(
        () => (window as unknown as { __menuHeaderTrace: Recording }).__menuHeaderTrace.done
      )
    )
    .toBe(true);
  const { samples } = await page.evaluate(
    () => (window as unknown as { __menuHeaderTrace: Recording }).__menuHeaderTrace
  );
  const disappearing = samples.filter((sample) => sample.phase === 'disappearing');
  const moving = samples.filter((sample) => sample.phase === 'moving');
  const appearing = samples.filter((sample) => sample.phase === 'appearing');
  expect(
    disappearing.some((sample) => sample.coins && sample.coins.alpha > 0 && sample.coins.alpha < 1)
  ).toBe(true);
  expect(
    disappearing.some(
      (sample) => sample.corner && sample.corner.alpha > 0 && sample.corner.alpha < 1
    )
  ).toBe(true);
  expect(
    disappearing.every(
      (sample) => !sample.corner || (sample.corner.y === 678 && !sample.corner.enabled)
    )
  ).toBe(true);
  expect(moving.every((sample) => !sample.corner)).toBe(true);
  expect(disappearing.every((sample) => sample.player?.x === 18 && sample.back?.alpha === 0)).toBe(
    true
  );
  expect(moving.some((sample) => sample.player!.x > 18 && sample.player!.x < 106)).toBe(true);
  expect(moving.every((sample) => !sample.coins && sample.back?.alpha === 0)).toBe(true);
  expect(appearing.some((sample) => sample.back!.alpha > 0 && sample.back!.alpha < 1)).toBe(true);
  expect(appearing.every((sample) => sample.player?.x === 106 && !sample.back?.enabled)).toBe(true);
  expect(Math.abs(moving[0].time - 100)).toBeLessThan(50);
  expect(Math.abs(appearing[0].time - 300)).toBeLessThan(50);
  expect(Math.abs(samples.at(-1)!.time - 400)).toBeLessThan(60);
  expect(samples.every((sample) => sample.settings?.x === 1190)).toBe(true);
  expect(samples.at(-1)!.back).toEqual({ alpha: 1, enabled: true });
  await interfaceScreen(page, 'profile');
  await page.screenshot({ path: info.outputPath('profile-header.png') });
});

test('only the character button remains in the bottom-right corner', async ({ page }, info) => {
  test.setTimeout(90_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const [screen, visible] of [
    ['home', true],
    ['lobby', true],
    ['events', true],
    ['watch-list', true],
    ['guest', false],
    ['profile', false],
    ['characters', false],
    ['shop-sticks', false],
    ['game-actions', false],
  ] as const) {
    await page.goto(
      new URL(`/screen-preview?embedded=1&screen=${screen}`, process.env.SKADI_URL).href
    );
    await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
    const ui = canvasUi(page);
    await expect(ui.getByRole('button', { name: 'Shop', exact: true })).toHaveCount(0);
    for (const title of ['My team']) {
      const button = ui.getByRole('button', { name: title, exact: true });
      if (visible) await expect(button).toBeVisible();
      else await expect(button).toBeHidden();
    }
    if (!visible) continue;
    for (const width of [1280, 640]) {
      await page.setViewportSize({ width, height: width === 1280 ? 800 : 420 });
      await page.evaluate(() => window.__skadiUi.frame());
      const canvas = (await page.locator('.applicationCanvas').boundingBox())!;
      const scale = canvas.width / 1280;
      const characters = await ui
        .getByRole('button', { name: 'My team', exact: true })
        .boundingBox();
      for (const bounds of [characters]) {
        expect(bounds.width).toBeCloseTo(72 * scale, 0);
        expect(bounds.height).toBeCloseTo(72 * scale, 0);
        expect(canvas.y + canvas.height - bounds.y - bounds.height).toBeCloseTo(18 * scale, 0);
      }
      expect(canvas.x + canvas.width - characters.x - characters.width).toBeCloseTo(18 * scale, 0);
      if (screen === 'home')
        await page.screenshot({ path: info.outputPath(`bottom-corner-actions-${width}.png`) });
    }
  }
});

test('hidden header buttons leave no gaps and reduced motion applies the final layout immediately', async ({
  page,
}, info) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await home(page);
  const ui = canvasUi(page);
  const initial = await interfaceControls(page);
  const originalSettings = initial.find((control) => control.name === 'game-settings')!.bounds;
  await ui.getByRole('button', { name: 'Settings', exact: true }).click();
  await ui.getByRole('button', { name: 'Zen mode', exact: true }).click();
  await Promise.all([
    page.waitForEvent('domcontentloaded'),
    ui.getByRole('button', { name: 'Reload', exact: true }).click(),
  ]);
  await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
  await interfaceScreen(page, 'home');
  await expect(ui.getByRole('button', { name: 'My team', exact: true })).toHaveCount(0);
  const packed = await interfaceControls(page);
  const settings = packed.find((control) => control.name === 'game-settings')!.bounds;
  expect(settings).toEqual(originalSettings);
  expect(
    packed.filter(
      (control) =>
        ['coin-count', 'ticket-SILVER', 'ticket-GOLD', 'characters-open'].includes(control.name) &&
        control.visible
    )
  ).toEqual([]);
  expect(await page.evaluate(() => window.__skadiUi.state().headerPhase)).toBe('idle');
  await clickInterface(page, 'player-nickname');
  await interfaceScreen(page, 'profile');
  const profile = await interfaceControls(page);
  expect(profile.find((control) => control.name === 'player-nickname')!.bounds.x).toBe(106);
  expect(profile.find((control) => control.name === 'menu-back')!.alpha).toBe(1);
  await page.screenshot({ path: info.outputPath('packed-zen-header.png') });
});

async function checkBalanceTransition(page: Page, screen: 'shop' | 'messages') {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await home(page);
  const homeControls = await interfaceControls(page);
  const entry = screen === 'shop' ? 'gem-count' : 'messages-open';
  const icon = screen === 'shop' ? 'gem-icon' : 'messages-open-icon';
  expect(homeControls.find((control) => control.name === icon)?.visible).toBe(true);
  await page.screenshot({
    path: test.info().outputPath(screen + '-button.png'),
    clip: homeControls.find((control) => control.name === entry)!.bounds,
  });
  const before = (await interfaceControls(page)).find((control) => control.name === 'coin-count')!
    .bounds.x;
  await page.evaluate(() => {
    const trace: { done: boolean; samples: Array<{ phase: string; x: number; alpha: number }> } = {
      done: false,
      samples: [],
    };
    Object.assign(window, { balanceHeaderTrace: trace });
    let started = false;
    const capture = () => {
      const phase = window.__skadiUi.state().headerPhase ?? 'idle';
      if (phase !== 'idle') started = true;
      if (started) {
        const coins = window.__skadiUi.controls().find((control) => control.name === 'coin-count')!;
        trace.samples.push({ phase, x: coins.bounds.x, alpha: coins.alpha });
        if (phase === 'idle') {
          trace.done = true;
          return;
        }
      }
      requestAnimationFrame(capture);
    };
    requestAnimationFrame(capture);
  });
  await clickInterface(page, entry);
  await interfaceScreen(page, screen);
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          (window as unknown as { balanceHeaderTrace: { done: boolean } }).balanceHeaderTrace.done
      )
    )
    .toBe(true);
  const trace = await page.evaluate(
    () =>
      (
        window as unknown as {
          balanceHeaderTrace: {
            done: boolean;
            samples: Array<{ phase: string; x: number; alpha: number }>;
          };
        }
      ).balanceHeaderTrace
  );
  expect(trace.done).toBe(true);
  const after = (await interfaceControls(page)).find((control) => control.name === 'coin-count')!
    .bounds.x;
  expect(trace.samples.every((sample) => sample.alpha === 1)).toBe(true);
  if (screen === 'shop') {
    // Both destinations retain Settings and Mail, so shared balances stay put.
    expect(after).toBe(before);
    expect(trace.samples.every((sample) => sample.x === before)).toBe(true);
  } else {
    expect(after).not.toBe(before);
    expect(
      trace.samples.some(
        (sample) => sample.phase === 'moving' && sample.x !== before && sample.x !== after
      )
    ).toBe(true);
  }
  const controls = await canvasUi(page).all();
  const header = controls.find((control) => control.name === 'menu-header')!;
  for (const name of ['ticket-SILVER', 'ticket-GOLD', 'coin-count', 'gem-count']) {
    const badge = controls.find((control) => control.name === name)!;
    expect(badge.ancestors).toContain(header.id);
  }
  expect(
    Math.abs(controls.find((control) => control.name === 'gem-count')!.bounds.width - 72)
  ).toBeLessThan(1);
  await canvasUi(page).getByRole('button', { name: 'Back', exact: true }).click();
  await interfaceScreen(page, 'home');
  expect(
    (await interfaceControls(page)).find((control) => control.name === 'coin-count')!.bounds.x
  ).toBe(before);
}

for (const screen of ['shop', 'messages'] as const) {
  test(`${screen} reuses the main account controls during its animated header transition`, async ({
    page,
  }) => {
    await checkBalanceTransition(page, screen);
  });
}
