/* This file is part of Pantheon. SPDX-License-Identifier: GPL-3.0-or-later */

import { type Page } from '@playwright/test';
import { test } from './utils/addon-test';
import { canvasUi, expect } from './utils/skadi-canvas';

async function open(page: Page) {
  await page.setViewportSize({ width: 640, height: 384 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(
    new URL('/screen-preview?embedded=1&screen=friendly', process.env.SKADI_URL).href
  );
  await expect(page.locator('#skadi-root')).toHaveAttribute('data-preview-ready', 'true');
  return page.locator('.applicationCanvas').evaluate((element) => {
    const canvas = element as HTMLCanvasElement & {
      skadiState(): { friendlyRoom: Record<string, unknown> };
    };
    return canvas.skadiState().friendlyRoom;
  });
}

async function apply(page: Page, values: Record<string, unknown>) {
  await page.locator('.applicationCanvas').evaluate((element, next) => {
    const canvas = element as HTMLCanvasElement & {
      skadiState(): Record<string, unknown>;
      skadiApply(state: unknown): void;
    };
    canvas.skadiApply({ ...canvas.skadiState(), ...next });
  }, values);
}

async function noRoomActions(page: Page) {
  for (const name of ['Add bot', 'Ready', 'Start match', 'Copy join link', 'My team'])
    await expect(canvasUi(page).getByRole('button', { name, exact: true })).toHaveCount(0);
  await expect(canvasUi(page).getByRole('button', { name: 'Back', exact: true })).toBeVisible();
}

test('failed friendly joins explain the failure and only offer valid next actions', async ({
  page,
}) => {
  const room = await open(page);
  const ui = canvasUi(page);
  for (const [reason, message, retry] of [
    ['missing', 'This friendly room is no longer available.', false],
    ['full', 'Room is full', true],
    [
      'busy',
      'Leave your current room or matchmaking queue before joining a friendly match.',
      false,
    ],
    ['unavailable', 'Unable to update the friendly room. Please try again.', true],
  ] as const) {
    await apply(page, {
      friendlyRoom: reason === 'unavailable' ? undefined : room,
      friendlyFailure: reason,
      friendlyError: message,
      friendlyPending: false,
    });
    await expect(ui.getByRole('alert', { name: message, exact: true })).toBeVisible();
    await noRoomActions(page);
    await expect(ui.getByRole('button', { name: 'Retry', exact: true })).toHaveCount(retry ? 1 : 0);
    expect((await ui.all()).filter((control) => control.name.startsWith('friendly-slot-'))).toEqual(
      []
    );
    expect(
      (await ui.all()).filter((control) => control.name.startsWith('friendly-portrait-'))
    ).toEqual([]);
  }
});

test('pending joins and starting rooms do not offer lobby mutations', async ({ page }) => {
  const room = await open(page);
  const ui = canvasUi(page);
  await apply(page, { friendlyRoom: undefined, friendlyError: '', friendlyPending: true });
  await expect(ui.getByRole('status', { name: 'Loading…', exact: true })).toBeVisible();
  await noRoomActions(page);
  await expect(ui.getByRole('button', { name: 'Retry', exact: true })).toHaveCount(0);
  for (const status of ['starting', 'started']) {
    await apply(page, {
      friendlyRoom: { ...room, status },
      friendlyPending: false,
    });
    await expect(ui.getByText('Starting match…', { exact: true })).toBeVisible();
    await noRoomActions(page);
    await expect(ui.getByRole('button', { name: 'Retry', exact: true })).toHaveCount(0);
  }
});
