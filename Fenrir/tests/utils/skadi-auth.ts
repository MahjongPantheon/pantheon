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

import { expect as playwrightExpect, type APIRequestContext, type Page } from '@playwright/test';
import { createTestAccounts } from './accounts';
import { canvasUi, expect } from './skadi-canvas';

/** Authentication uses the real native controls hosted by Forseti. */
export const authUi = (page: Page) => page.frameLocator('.skadiLoginPanel iframe');

/** Choose an entry path using the same native controls as a player. */
export async function chooseLogin(
  page: Page,
  choice: 'email' | 'code' | 'register' | 'signup' | 'guest' = 'email'
) {
  const form = authUi(page);
  const field =
    choice === 'email'
      ? 'forseti-login-email'
      : choice === 'code'
        ? 'forseti-login-code'
        : choice === 'register'
          ? 'forseti-register-username'
          : undefined;
  if (field && (await form.getByTestId(field).isVisible())) return;
  const back = form.getByTestId('forseti-login-back');
  if (await back.isVisible()) await back.click();
  await form.locator(`input[name="login-choice"][value="${choice}"]`).check();
  await form.getByTestId('forseti-login-continue').click();
}

/** Ordinary game suites start with returning players; onboarding has its own fresh-account suite. */
export async function createReturningSkadiAccounts(request: APIRequestContext, count: number) {
  const people = await createTestAccounts(request, count);
  const endpoint = new URL('/v2/common.Frey/', process.env.FREY_URL);
  await Promise.all(
    people.map(async (person) => {
      const response = await request.post(new URL('Authorize', endpoint).href, {
        data: { email: person.email, password: person.password },
      });
      await playwrightExpect(response).toBeOK();
      const identity = await response.json();
      const completed = await request.post(new URL('CompleteOnlineWelcome', endpoint).href, {
        data: {},
        headers: {
          'X-Current-Person-Id': String(identity.personId),
          'X-Auth-Token': identity.authToken,
        },
      });
      await playwrightExpect(completed).toBeOK();
    })
  );
  return people;
}

/** Close the optional name editor while keeping the existing account name. */
export async function dismissWelcomeNickname(page: Page) {
  const dialog = page.locator('dialog.skadiNicknameOverlay');
  await playwrightExpect(dialog).toBeVisible();
  await dialog.locator('.skadiNicknameClose').click();
  await playwrightExpect(dialog).toBeHidden();
}

/** Exercise the real reveal/continue controls for newly registered accounts in English. */
export async function finishWelcome(page: Page) {
  const ui = canvasUi(page);
  await expect(
    ui.getByRole('dialog', { name: 'Welcome to Little Sparrow', exact: true })
  ).toBeVisible({ timeout: 30_000 });
  for (let index = 0; index < 3; index++) {
    await expect(
      ui.getByRole('button', { name: /^Click to (reveal the message|continue|enter)$/ })
    ).toBeVisible({ timeout: 30_000 });
    const reveal = ui.getByRole('button', { name: 'Click to reveal the message', exact: true });
    if (await reveal.isVisible()) await reveal.click();
    await ui
      .getByRole('button', {
        name: index === 2 ? 'Click to enter' : 'Click to continue',
        exact: true,
      })
      .click();
    if (index === 1) {
      const dialog = page.locator('dialog.skadiNicknameOverlay');
      await playwrightExpect
        .poll(
          async () =>
            (await dialog.isVisible()) ||
            (await reveal.isVisible()) ||
            (await ui.getByRole('button', { name: 'Click to enter', exact: true }).isVisible())
        )
        .toBe(true);
      if (await dialog.isVisible()) await dismissWelcomeNickname(page);
    }
  }
  await expect(
    ui.getByRole('dialog', { name: 'Welcome to Little Sparrow', exact: true })
  ).toBeHidden();
}
