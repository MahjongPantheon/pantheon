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

import { test, expect, type Page } from '@playwright/test';
import { AnnualGameReportResponse } from '../../Common/tsclients/proto/mimir.pb';
import { createTestAccounts } from './utils/accounts';

async function login(page: Page, email: string, password: string) {
  await page.goto(`${process.env.FORSETI_URL}/profile/login`);
  await page.getByTestId('forseti-login-email').fill(email);
  await page.getByTestId('forseti-login-password').fill(password);
  await page.getByTestId('forseti-login-submit').click();
  await expect(page).not.toHaveURL(/profile\/login/);
}

test('superadmin generates and copies a real annual report across Mimir and Frey', async ({
  page,
}, info) => {
  test.skip(
    !process.env.E2E_SUPERADMIN_EMAIL &&
      !new URL(process.env.FORSETI_URL!).hostname.endsWith('.pantheon.local'),
    'Configure superadmin credentials outside development'
  );
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: async (value: string) => {
          (window as any).__copiedAnnualReport = value;
        },
      },
    });
  });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await login(
    page,
    process.env.E2E_SUPERADMIN_EMAIL ?? 'admin@localhost.localdomain',
    process.env.E2E_SUPERADMIN_PASSWORD ?? '123456'
  );
  await page.getByTestId('forseti-menu-sidebar-annual-report').click();
  const text = page.getByTestId('annual-report-text');
  await expect(text).toHaveValue(/Accounts in system: \d+/);
  await page.getByTestId('annual-first-year').fill('2023');
  await page.getByTestId('annual-last-year').fill('2025');
  const response = page.waitForResponse((value) =>
    value.url().endsWith('/common.Mimir/GetAnnualGameReport')
  );
  await page.getByTestId('annual-generate').click();
  const reportResponse = await response;
  expect(reportResponse.ok()).toBe(true);
  const report = AnnualGameReportResponse.decode(new Uint8Array(await reportResponse.body()));
  expect(report.years.map((year) => year.year)).toEqual([2023, 2024, 2025]);
  await expect(text).toHaveValue(/\(2023 \/ 2024 \/ 2025\)/);
  await expect(text).toHaveValue(/Little Sparrow games outside events:/);
  await expect(text).toHaveValue(/Account figures as of/);
  await page.getByTestId('annual-copy').click();
  expect(await page.evaluate(() => (window as any).__copiedAnnualReport)).toBe(
    await text.inputValue()
  );
  await page.screenshot({ path: info.outputPath('annual-report-desktop.png'), fullPage: true });
  await page.getByTestId('forseti-menu-sidebar-language').click();
  await page.getByTestId('forseti-menu-sidebar-language-ru').click();
  await expect(text).toHaveValue(/Начато событий:/);
  await expect(text).toHaveValue(/Сыграно игр в событиях:/);
  await expect(text).toHaveValue(/Аккаунтов в системе:/);
  await expect(text).toHaveValue(/Дабл\/триплроны:/);
  await page.screenshot({ path: info.outputPath('annual-report-russian.png'), fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(text).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.screenshot({ path: info.outputPath('annual-report-mobile.png'), fullPage: true });
});

test('ordinary accounts cannot open the report or call either statistics API', async ({
  page,
  request,
}) => {
  const [person] = await createTestAccounts(request, 1);
  const authorization = await request.post(`${process.env.FREY_URL}/v2/common.Frey/Authorize`, {
    data: { email: person.email, password: person.password },
  });
  expect(authorization.ok()).toBe(true);
  const credentials = await authorization.json();
  const headers = {
    'X-Current-Person-Id': String(credentials.personId),
    'X-Auth-Token': credentials.authToken,
  };
  for (const [url, data] of [
    [
      `${process.env.MIMIR_URL}/v2/common.Mimir/GetAnnualGameReport`,
      { startYear: 2023, endYear: 2025 },
    ],
    [`${process.env.FREY_URL}/v2/common.Frey/GetAccountStatistics`, {}],
  ] as const) {
    const response = await request.post(url, { data, headers });
    expect(response.status()).toBe(403);
    expect((await response.json()).code).toBe('permission_denied');
  }
  await login(page, person.email, person.password);
  await expect(page.getByTestId('forseti-menu-sidebar-annual-report')).toHaveCount(0);
  await page.goto(`${process.env.FORSETI_URL}/annual-report`);
  await expect(page).not.toHaveURL(/annual-report/);
  await expect(page.getByTestId('forseti-annual-report-page')).toHaveCount(0);
});
