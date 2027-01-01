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
import { authUi, chooseLogin } from './utils/skadi-auth';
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
  await chooseLogin(page, 'guest');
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

test('SKADI-111: login choices, Back and Continue preserve drafts and fit desktop and mobile', async ({
  page,
}) => {
  await page.goto(process.env.SKADI_URL!);
  const form = authUi(page);
  await expect(form.getByRole('radio')).toHaveCount(5);
  await expect(form.getByLabel('Email', { exact: true })).toHaveCount(0);
  await expect(form.getByRole('button', { name: 'Play anonymously', exact: true })).toHaveCount(0);
  await expect(form.getByRole('tab')).toHaveCount(0);
  await expect(form.getByRole('radio').nth(0)).toBeChecked();
  await form.getByRole('radio').nth(0).focus();
  await page.keyboard.press('ArrowDown');
  await expect(form.getByRole('radio').nth(1)).toBeChecked();
  await page.keyboard.press('ArrowDown');
  await expect(form.getByRole('radio').nth(2)).toBeChecked();
  await page.keyboard.press('Enter');
  const phrase = form.getByLabel('Code phrase', { exact: true });
  await expect(phrase).toBeFocused();
  await phrase.fill('visible pasted phrase');
  await expect(phrase).toHaveAttribute('type', 'text');
  await expect(phrase).toHaveAttribute('autocapitalize', 'none');
  await form.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(form.getByRole('radio').nth(2)).toBeChecked();
  await chooseLogin(page);
  const email = form.getByLabel('Email', { exact: true });
  const password = form.getByLabel('Password', { exact: true });
  await email.fill('draft@example.test');
  await password.fill('retained password');
  await chooseLogin(page, 'register');
  const username = form.getByLabel('Username', { exact: true });
  await username.fill('DraftPlayer');
  await chooseLogin(page, 'code');
  await expect(phrase).toHaveValue('visible pasted phrase');
  await chooseLogin(page);
  await expect(email).toHaveValue('draft@example.test');
  await expect(password).toHaveValue('retained password');
  for (const viewport of [
    { width: 1280, height: 768 },
    { width: 960, height: 640 },
    { width: 640, height: 360 },
  ]) {
    await page.setViewportSize(viewport);
    const geometry = await form.locator('.embeddedAuth').evaluate((root) => ({
      width: root.clientWidth,
      scrollWidth: root.scrollWidth,
      controls: [...root.querySelectorAll('input, button')].map((element) => {
        const { x, right, width } = element.getBoundingClientRect();
        return { x, right, width };
      }),
    }));
    expect(geometry.scrollWidth).toBe(geometry.width);
    expect(
      geometry.controls.every((control) => control.x >= 0 && control.right <= geometry.width)
    ).toBe(true);
    await expect(form.getByRole('button', { name: 'Back', exact: true })).toBeVisible();
  }
  await chooseLogin(page, 'register');
  await expect(username).toHaveValue('DraftPlayer');
  await username.fill('');
  await form.getByRole('button', { name: 'Confirm', exact: true }).click();
  await expect(form.getByRole('alert')).toBeVisible();
  await form.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(form.getByRole('alert')).toHaveCount(0);
  await expect(form.getByTestId('forseti-login-continue')).toBeVisible();
  for (const viewport of [
    { width: 640, height: 360 },
    { width: 568, height: 320 },
    { width: 1024, height: 300 },
  ]) {
    await page.setViewportSize(viewport);
    await expect
      .poll(() =>
        form.locator('.embeddedAuth').evaluate((root) => {
          const controls = [...root.querySelectorAll('input, button')];
          return (
            root.scrollWidth <= window.innerWidth &&
            document.documentElement.scrollHeight <= window.innerHeight &&
            controls.every((control) => {
              const bounds = control.getBoundingClientRect();
              return bounds.top >= 0 && bounds.bottom <= window.innerHeight;
            })
          );
        })
      )
      .toBe(true);
  }
  await page.screenshot({ path: test.info().outputPath('login-choices-mobile.png') });
});

for (const [language, back, next] of [
  ['ru', 'Назад', 'Продолжить'],
  ['be', 'Назад', 'Працягнуць'],
  ['de', 'Zurück', 'Weiter'],
  ['ko', '뒤로', '계속'],
  ['jp', '戻る', '続ける'],
  ['cn', '返回', '继续'],
]) {
  test(`landscape login choices fit without scrolling in ${language}`, async ({
    page,
    context,
  }) => {
    await context.addCookies([
      { name: 'lng', value: language, domain: process.env.COOKIE_DOMAIN!, path: '/' },
    ]);
    await page.goto(process.env.SKADI_URL!);
    const form = authUi(page);
    await expect(form.getByTestId('forseti-login-continue')).toBeVisible();
    await expect(form.getByTestId('forseti-login-continue')).toHaveText(next);
    await expect(form.getByRole('radio').first()).not.toHaveAccessibleName(
      'I have a Pantheon account (email/password)'
    );
    for (const viewport of [
      { width: 640, height: 360 },
      { width: 568, height: 320 },
      { width: 1024, height: 300 },
    ]) {
      await page.setViewportSize(viewport);
      await expect
        .poll(() =>
          form.locator('.embeddedAuth').evaluate((root) => {
            const controls = [...root.querySelectorAll('input, button')];
            return (
              root.scrollWidth <= window.innerWidth &&
              document.documentElement.scrollHeight <= window.innerHeight &&
              controls.every((control) => {
                const bounds = control.getBoundingClientRect();
                return bounds.top >= 0 && bounds.bottom <= window.innerHeight;
              })
            );
          })
        )
        .toBe(true);
    }
    await chooseLogin(page);
    await expect(form.getByTestId('forseti-login-back')).toHaveText(back);
    await form.getByTestId('forseti-login-back').click();
    await expect(form.getByTestId('forseti-login-continue')).toHaveText(next);
  });
}

test('Pantheon registration opens the ordinary Forseti sign-up page from Continue', async ({
  page,
  context,
}) => {
  await page.goto(process.env.SKADI_URL!);
  const opened = context.waitForEvent('page');
  await chooseLogin(page, 'signup');
  const signup = await opened;
  try {
    await signup.waitForURL(new URL('/profile/signup', process.env.FORSETI_URL).href);
    await expect(signup.getByTestId('forseti-signup-email')).toBeVisible();
    await expect(signup.getByTestId('forseti-signup-password')).toBeVisible();
    await expect(authUi(page).getByTestId('forseti-login-continue')).toBeVisible();
    expect(await signup.evaluate(() => window.opener)).toBeNull();
  } finally {
    await signup.close();
  }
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
    await expect(authUi(page).getByTestId('forseti-login-continue')).toBeVisible();
    await expect(loading).toBeHidden();
  } finally {
    release();
  }
});
