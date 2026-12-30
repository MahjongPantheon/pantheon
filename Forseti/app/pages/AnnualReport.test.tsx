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

import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MantineProvider } from '@mantine/core';
import { AnnualGameReportResponse, AnnualGameStatistics } from 'tsclients/proto/mimir.pb';
import { AccountStatisticsResponse } from 'tsclients/proto/frey.pb';
import { auth, authCtx, PrivilegesLevel } from '../hooks/auth';
import { AnnualReport } from './AnnualReport';

const { api } = vi.hoisted(() => ({
  api: { getAnnualGameReport: vi.fn(), getAccountStatistics: vi.fn() },
}));
const i18n = {
  _t: (value: string, args: Array<string | number> = []) =>
    args.reduce<string>((text, arg, index) => text.replace(`%${index + 1}`, String(arg)), value),
};
vi.mock('../hooks/api', () => ({ useApi: () => api }));
vi.mock('../hooks/i18n', () => ({ useI18n: () => i18n }));
vi.mock('wouter', () => ({ Redirect: () => <div>Redirected</div> }));
let container: HTMLDivElement;
let root: Root;
const currentYear = new Date().getUTCFullYear();
beforeEach(() => {
  vi.resetAllMocks();
  api.getAnnualGameReport.mockImplementation(async (startYear, endYear) =>
    AnnualGameReportResponse.initialize({
      years: Array.from({ length: endYear - startYear + 1 }, (_, index) =>
        AnnualGameStatistics.initialize({ year: startYear + index, games: (index + 1) * 100 })
      ),
      generatedAt: new Date().toISOString(),
      undatedEvents: 2,
    })
  );
  api.getAccountStatistics.mockResolvedValue(
    AccountStatisticsResponse.initialize({
      totalAccounts: 2883,
      activeAccounts: 600,
      generatedAt: new Date().toISOString(),
    })
  );
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.restoreAllMocks();
});
async function render(level = PrivilegesLevel.SUPERADMIN, loading = false) {
  await act(async () =>
    root.render(
      <MantineProvider env='test'>
        <authCtx.Provider value={{ ...auth, privilegesLevel: level, privilegesLoading: loading }}>
          <AnnualReport />
        </authCtx.Provider>
      </MantineProvider>
    )
  );
}
async function type(id: string, value: string) {
  const input = container.querySelector<HTMLInputElement>(`[data-testid="${id}"]`)!;
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}
async function generate() {
  await act(async () =>
    container.querySelector<HTMLButtonElement>('[data-testid="annual-generate"]')!.click()
  );
}

it('waits for privileges and never requests report or account data for ordinary administrators', async () => {
  await render(PrivilegesLevel.NOBODY, true);
  expect(api.getAnnualGameReport).not.toHaveBeenCalled();
  expect(api.getAccountStatistics).not.toHaveBeenCalled();
  await render(PrivilegesLevel.ADMIN);
  expect(container.textContent).toContain('Redirected');
  expect(api.getAnnualGameReport).not.toHaveBeenCalled();
  await render();
  expect(api.getAnnualGameReport).toHaveBeenCalledExactlyOnceWith(currentYear - 2, currentYear);
  expect(api.getAccountStatistics).toHaveBeenCalledOnce();
  expect(
    container.querySelector<HTMLTextAreaElement>('[data-testid="annual-report-text"]')!.value
  ).toContain('Accounts in system: 2883');
  expect(container.textContent).toContain('The current year is incomplete.');
  expect(container.textContent).toContain('Undated events excluded: 2');
});

it('validates year ranges, generates a selected range and leaves the report text available for manual copying', async () => {
  await render();
  await type('annual-first-year', String(currentYear - 10));
  expect(
    container.querySelector<HTMLButtonElement>('[data-testid="annual-generate"]')!.disabled
  ).toBe(true);
  await type('annual-first-year', '');
  expect(
    container.querySelector<HTMLButtonElement>('[data-testid="annual-generate"]')!.disabled
  ).toBe(true);
  await type('annual-first-year', '2023');
  await type('annual-last-year', '2025');
  await generate();
  expect(api.getAnnualGameReport).toHaveBeenLastCalledWith(2023, 2025);
  const text = container.querySelector<HTMLTextAreaElement>('[data-testid="annual-report-text"]')!;
  expect(text.readOnly).toBe(true);
  expect(text.value).toContain('(2023 / 2024 / 2025)');
  expect(text.value).toContain('Event games played: 100 / 200 / 300 📈 +50%');
  expect(container.querySelector('[data-testid="annual-copy"]')).not.toBeNull();
});

it('shows load failures and lets the superadmin retry the same selection', async () => {
  api.getAnnualGameReport.mockRejectedValueOnce(new Error('Report unavailable'));
  await render();
  expect(container.textContent).toContain('Report unavailable');
  expect(container.querySelector('[data-testid="annual-report-text"]')).toBeNull();
  await generate();
  expect(container.textContent).not.toContain('Report unavailable');
  expect(container.querySelector('[data-testid="annual-report-text"]')).not.toBeNull();
});

it('ignores a late response after privileges are revoked', async () => {
  let resolve!: (value: AnnualGameReportResponse) => void;
  api.getAnnualGameReport.mockImplementationOnce(
    () =>
      new Promise<AnnualGameReportResponse>((ready) => {
        resolve = ready;
      })
  );
  await render();
  await render(PrivilegesLevel.ADMIN);
  await act(async () => resolve(AnnualGameReportResponse.initialize({ years: [] })));
  expect(container.textContent).toContain('Redirected');
  expect(container.querySelector('[data-testid="annual-report-text"]')).toBeNull();
});

it('shows Twirp messages and a fallback for errors without a message', async () => {
  api.getAnnualGameReport.mockRejectedValueOnce({ msg: 'Invalid report years' });
  await render();
  expect(container.textContent).toContain('Invalid report years');
  api.getAnnualGameReport.mockRejectedValueOnce({});
  await generate();
  expect(container.textContent).toContain('Error has occurred');
});
