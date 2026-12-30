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
import { expect } from '@playwright/test';
import { authUi } from './utils/skadi-auth';
import { canvasUi, expect as canvasExpect } from './utils/skadi-canvas';

test('the native login panel fades out for 200 ms and releases its input immediately', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (keyframes, options) {
      const animation = animate.call(this, keyframes, options);
      if (
        this.classList.contains('skadiLoginOverlay') &&
        Array.isArray(keyframes) &&
        String(keyframes.at(-1)?.opacity) === '0'
      )
        animation.pause();
      return animation;
    };
  });
  await page.goto(process.env.SKADI_URL!);
  const form = authUi(page);
  await expect(form.getByLabel('Email', { exact: true })).toBeVisible();
  await form.getByRole('button', { name: 'Play anonymously', exact: true }).click();
  const overlay = page.locator('.skadiLoginOverlay');
  await expect(overlay).toHaveAttribute('inert', '');
  expect(
    await overlay.evaluate((element) => element.getAnimations()[0].effect!.getTiming().duration)
  ).toBe(200);
  await overlay.evaluate((element) => element.getAnimations()[0].finish());
  await expect(overlay).toHaveCount(0);
  await canvasExpect(
    canvasUi(page).getByRole('button', { name: 'Join match', exact: true })
  ).toBeVisible();
});

test.describe('native login tabs', () => {
  const viewport = { width: 1280, height: 768 };
  test.use({ viewport, deviceScaleFactor: 2 });
  test('SKADI-111: joined tabs preserve credentials and fit both native form sizes', async ({
    page,
  }) => {
    test.setTimeout(120000);
    await page.goto(process.env.SKADI_URL!);
    const form = authUi(page);
    const emailTab = form.getByRole('tab', { name: 'Log in with email', exact: true });
    const codeTab = form.getByRole('tab', { name: 'Log in with code phrase', exact: true });
    const registerTab = form.getByRole('tab', { name: 'Register', exact: true });
    await expect(emailTab).toBeVisible({ timeout: 30000 });
    await expect
      .poll(() =>
        page.evaluate(async () => {
          const path = '/app/testing/sceneInspection.ts';
          const { currentScene } = await import(path);
          return currentScene()?.status().loading;
        })
      )
      .toBe(false);
    await canvasExpect(
      canvasUi(page).getByRole('button', { name: 'Settings', exact: true })
    ).toBeHidden();
    await page.locator('.applicationCanvas').focus();
    await page.keyboard.press('Tab');
    await canvasExpect(
      canvasUi(page).getByRole('button', { name: 'Language', exact: true })
    ).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(emailTab).toBeFocused();
    const active = (await emailTab.boundingBox())!;
    const inactive = (await codeTab.boundingBox())!;
    expect(active.height - inactive.height).toBe(3);
    expect(active.y + active.height).toBe(inactive.y + inactive.height);
    await expect(form.locator('header, nav, footer, h1, h2')).toHaveCount(0);
    const email = form.getByLabel('Email', { exact: true });
    const password = form.getByLabel('Password', { exact: true });
    await expect(email).toHaveAttribute('placeholder', 'Email');
    await expect(password).toHaveAttribute('placeholder', 'Password');
    await expect(form.locator('label')).toHaveCount(0);
    await email.fill('draft@example.test');
    await password.fill('retained password');
    const emailHeight = (await page.locator('.skadiLoginPanel').boundingBox())!.height;
    const checkGeometry = async () => {
      // Reuse the same form for layout coverage; keyboard and draft behavior
      // does not change with viewport size and only needs one complete journey.
      for (const size of [viewport, { width: 960, height: 640 }]) {
        await page.setViewportSize(size);
        const geometry = await form.locator('.embeddedAuth').evaluate((root) => {
          const fields = root.querySelector('.embeddedAuth-fields')!;
          const rows = [...fields.children].map((element) => element.getBoundingClientRect());
          const panel = root.querySelector('.embeddedAuth-panel')!;
          return {
            gaps: rows.slice(1).map((row, index) => row.top - rows[index].bottom),
            bottom: panel.getBoundingClientRect().bottom - rows.at(-1)!.bottom,
            cuts: [panel, ...root.querySelectorAll('button')].map(
              (element) => getComputedStyle(element).clipPath
            ),
            backgrounds: [
              document.documentElement,
              document.body,
              document.querySelector('#forseti-root')!,
            ].map((element) => getComputedStyle(element).backgroundColor),
          };
        });
        expect(geometry.gaps.every((gap) => gap === 16)).toBe(true);
        expect(geometry.bottom).toBe(17);
        expect(geometry.cuts.every((cut) => cut === 'none')).toBe(true);
        expect(geometry.backgrounds).toEqual([
          'rgba(0, 0, 0, 0)',
          'rgba(0, 0, 0, 0)',
          'rgba(0, 0, 0, 0)',
        ]);
        const bounds = await form.locator('.embeddedAuth').boundingBox();
        await expect
          .poll(async () =>
            Math.abs(
              (await page.locator('.skadiLoginPanel').boundingBox())!.height - bounds!.height
            )
          )
          .toBeLessThanOrEqual(1);
        const selected = (await form.getByRole('tab', { selected: true }).boundingBox())!;
        const unselected = (await form
          .getByRole('tab', { selected: false })
          .first()
          .boundingBox())!;
        expect(selected.height - unselected.height).toBe(3);
        expect(selected.y + selected.height).toBe(unselected.y + unselected.height);
        const panel = form.getByRole('tabpanel');
        const panelBounds = (await panel.boundingBox())!;
        const action = (await panel.getByRole('button').last().boundingBox())!;
        const field = (await panel.locator('input').first().boundingBox())!;
        expect(action.width).toBeLessThan(field.width);
        expect(action.x + action.width).toBe(field.x + field.width);
        const guest = (await form
          .getByRole('button', { name: 'Play anonymously', exact: true })
          .boundingBox())!;
        expect(guest.width).toBeLessThan(panelBounds.width);
        expect(guest.y - panelBounds.y - panelBounds.height).toBe(44);
        expect(guest.x + guest.width).toBe(panelBounds.x + panelBounds.width);
      }
      await page.setViewportSize(viewport);
    };
    await checkGeometry();
    const submit = form.getByRole('button', { name: 'Log in', exact: true });
    const submitBounds = (await submit.boundingBox())!;
    const fieldBounds = (await email.boundingBox())!;
    expect(submitBounds.width).toBeLessThan(fieldBounds.width);
    expect(submitBounds.x + submitBounds.width).toBe(fieldBounds.x + fieldBounds.width);
    const guestBounds = (await form
      .getByRole('button', { name: 'Play anonymously', exact: true })
      .boundingBox())!;
    const panelBounds = (await form.getByRole('tabpanel').boundingBox())!;
    expect(guestBounds.width).toBeLessThan(panelBounds.width);
    expect(guestBounds.y - panelBounds.y - panelBounds.height).toBe(44);
    expect(guestBounds.x + guestBounds.width).toBe(panelBounds.x + panelBounds.width);
    await page.screenshot({ path: test.info().outputPath('email-tabs.png') });
    await codeTab.click();
    const phrase = form.getByLabel('Code phrase', { exact: true });
    await phrase.fill('retained phrase');
    await expect(form.getByText('Code phrase', { exact: true })).toHaveCount(0);
    await checkGeometry();
    expect((await page.locator('.skadiLoginPanel').boundingBox())!.height).toBeLessThan(
      emailHeight
    );
    await codeTab.focus();
    await page.keyboard.press('ArrowLeft');
    await expect(emailTab).toBeFocused();
    await expect(email).toHaveValue('draft@example.test');
    await expect(password).toHaveValue('retained password');
    await page.keyboard.press('Tab');
    await expect(email).toBeFocused();
    await codeTab.click();
    await expect(phrase).toHaveValue('retained phrase');
    await page.keyboard.press('End');
    await expect(registerTab).toBeFocused();
    await form.getByLabel('Username', { exact: true }).fill('TabPlayer');
    await checkGeometry();
    const guest = form.getByRole('button', { name: 'Play anonymously', exact: true });
    expect(await guest.evaluate((element) => !!element.closest('[role="tabpanel"]'))).toBe(false);
    await expect(form.getByRole('button', { name: 'Back to login', exact: true })).toHaveCount(0);
    await page.screenshot({ path: test.info().outputPath('register-tab.png') });
    await canvasExpect(
      canvasUi(page).getByRole('button', { name: 'Settings', exact: true })
    ).toBeHidden();
    await registerTab.focus();
    await page.keyboard.press('Home');
    await expect(emailTab).toBeFocused();
    await expect(email).toHaveValue('draft@example.test');
    await page.setViewportSize({ width: 640, height: 960 });
    await expect(page.locator('.skadiLoginOverlay')).toBeVisible();
    await expect(email).toHaveValue('draft@example.test');
    await page.setViewportSize(viewport);
    await expect(email).toHaveValue('draft@example.test');
    await registerTab.click();
    await expect(form.getByLabel('Username', { exact: true })).toHaveValue('TabPlayer');
    await form.getByLabel('Username', { exact: true }).fill('');
    await form.getByRole('button', { name: 'Confirm', exact: true }).click();
    const error = form.getByRole('alert');
    const action = form.getByRole('button', { name: 'Confirm', exact: true });
    await expect(error).toBeVisible();
    for (const size of [viewport, { width: 960, height: 640 }]) {
      await page.setViewportSize(size);
      const errorBounds = (await error.boundingBox())!;
      const actionBounds = (await action.boundingBox())!;
      expect(errorBounds.x).toBe(
        (await form.getByLabel('Username', { exact: true }).boundingBox())!.x
      );
      expect(errorBounds.x + errorBounds.width).toBeLessThan(actionBounds.x);
      expect(errorBounds.y + errorBounds.height / 2).toBeCloseTo(
        actionBounds.y + actionBounds.height / 2,
        0
      );
      await page.screenshot({ path: test.info().outputPath(`inline-error-${size.width}.png`) });
    }
  });
});

test('iframe loading indicator waits for the isolated form and rejects forged readiness', async ({
  page,
}) => {
  test.setTimeout(60000);
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/profile/login/embedded?**', async (route) => {
    await gate;
    await route.continue();
  });
  try {
    await page.goto(process.env.SKADI_URL!);
    const loading = page.locator('.skadiLoginLoading');
    await expect(loading).toBeVisible({ timeout: 30000 });
    await expect(loading).toHaveText('');
    await page.evaluate(() => {
      const frame = document.querySelector<HTMLIFrameElement>('.skadiLoginPanel iframe')!;
      window.dispatchEvent(
        new MessageEvent('message', {
          source: frame.contentWindow,
          origin: new URL(frame.src).origin,
          data: { type: 'pantheon.login.ready', height: 400, nonce: 'wrong' },
        })
      );
    });
    await expect(loading).toBeVisible();
    release();
    await expect(authUi(page).getByLabel('Email', { exact: true })).toBeVisible();
    await expect(loading).toBeHidden();
  } finally {
    release();
  }
});
