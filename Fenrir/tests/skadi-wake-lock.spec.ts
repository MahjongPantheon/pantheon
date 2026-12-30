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
import { expect, type Page } from '@playwright/test';

async function mockWakeLock(page: Page) {
  await page.addInitScript(() => {
    const state = { requests: 0, releases: 0, types: [] as string[] };
    let mode: 'normal' | 'delay' | 'reject' | 'unsupported' = 'normal';
    let resolvePending: ((lock: Lock) => void) | undefined;
    class Lock extends EventTarget {
      released = false;
      release() {
        if (!this.released) {
          this.released = true;
          state.releases++;
          this.dispatchEvent(new Event('release'));
        }
        return Promise.resolve();
      }
    }
    Object.defineProperty(navigator, 'wakeLock', {
      configurable: true,
      get: () =>
        mode === 'unsupported'
          ? undefined
          : {
              request(type: string) {
                state.requests++;
                state.types.push(type);
                const requestedMode = mode;
                mode = 'normal';
                if (requestedMode === 'reject')
                  return Promise.reject(new Error('Power saving policy'));
                if (requestedMode === 'delay')
                  return new Promise<Lock>((resolve) => {
                    resolvePending = resolve;
                  });
                return Promise.resolve(new Lock());
              },
            },
    });
    (window as any).__screenWakeTest = {
      state,
      mode: (value: typeof mode) => {
        mode = value;
      },
      resolve: () => resolvePending?.(new Lock()),
    };
  });
}

async function home(page: Page) {
  await mockWakeLock(page);
  await page.goto(new URL('/screen-preview?embedded=1&screen=home', process.env.SKADI_URL).href);
  await page.waitForFunction(
    () => document.getElementById('skadi-root')?.dataset.previewReady === 'true'
  );
}
const counters = (page: Page) => page.evaluate(() => (window as any).__screenWakeTest.state);

async function createKeeper(page: Page) {
  await page.evaluate(async () => {
    const path = '/app/gui/helpers/screenAwake.ts';
    const { ScreenAwake } = await import(path);
    (window as any).__screenKeeper = new ScreenAwake();
  });
}

test('screen locks follow table activity and visibility and stop after disposal', async ({
  page,
}) => {
  await home(page);
  expect(await counters(page)).toEqual({ requests: 0, releases: 0, types: [] });
  await createKeeper(page);
  await page.evaluate(() => (window as any).__screenKeeper.setActive(true));
  await expect.poll(() => counters(page)).toEqual({ requests: 1, releases: 0, types: ['screen'] });
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect.poll(() => counters(page)).toMatchObject({ requests: 1, releases: 1 });
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: false });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect.poll(() => counters(page)).toMatchObject({ requests: 2, releases: 1 });
  await page.evaluate(() => {
    const keeper = (window as any).__screenKeeper;
    keeper.setActive(false);
    keeper.dispose();
    keeper.setActive(true);
  });
  await expect.poll(() => counters(page)).toMatchObject({ requests: 2, releases: 2 });
});

for (const resume of [false, true]) {
  test(`a pending screen lock respects leaving the table${resume ? ' and immediately returning' : ''}`, async ({
    page,
  }) => {
    await home(page);
    await createKeeper(page);
    await page.evaluate((returning) => {
      (window as any).__screenWakeTest.mode('delay');
      const keeper = (window as any).__screenKeeper;
      keeper.setActive(true);
      keeper.setActive(false);
      if (returning) keeper.setActive(true);
      (window as any).__screenWakeTest.resolve();
    }, resume);
    await expect
      .poll(() => counters(page))
      .toMatchObject({ requests: resume ? 2 : 1, releases: 1 });
    await page.evaluate(() => (window as any).__screenKeeper.dispose());
    await expect
      .poll(() => counters(page))
      .toMatchObject({ requests: resume ? 2 : 1, releases: resume ? 2 : 1 });
  });
}

for (const mode of ['reject', 'unsupported']) {
  test(`screen lock ${mode} leaves the application usable without repeated requests`, async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await home(page);
    await createKeeper(page);
    await page.evaluate((requestedMode) => {
      (window as any).__screenWakeTest.mode(requestedMode);
      (window as any).__screenKeeper.setActive(true);
    }, mode);
    await expect.poll(() => counters(page)).toMatchObject({ requests: mode === 'reject' ? 1 : 0 });
    await page.evaluate(() => {
      const keeper = (window as any).__screenKeeper;
      keeper.setActive(true);
      keeper.setActive(true);
      keeper.dispose();
    });
    expect(await counters(page)).toMatchObject({
      requests: mode === 'reject' ? 1 : 0,
      releases: 0,
    });
    expect(errors).toEqual([]);
  });
}

test('the live game bridge acquires one screen lock for its table', async ({ page }) => {
  await mockWakeLock(page);
  await page.goto(new URL('/__scene-tests__', process.env.SKADI_URL).href);
  await page.waitForFunction(() => !!(window as any).__skadiSceneTest);
  await page.evaluate(() => (window as any).__skadiSceneTest.whenIdle());
  await expect.poll(() => counters(page)).toEqual({ requests: 1, releases: 0, types: ['screen'] });
});
