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

import { AnnualGameStatistics, AnnualGameReportResponse } from 'tsclients/proto/mimir.pb';
import { AccountStatisticsResponse } from 'tsclients/proto/frey.pb';
import { annualChange, annualReportText } from './annualReport';
const i18n = {
  _t: (value: string, args: Array<string | number> = []) =>
    args.reduce<string>((text, arg, index) => text.replace(`%${index + 1}`, String(arg)), value),
};

it.each([
  [182, 261, '+43%'],
  [10448, 15414, '+48%'],
  [24, 18, '-25%'],
  [427, 866, '+103%'],
  [1, 0, '-100%'],
  [1, 1, '0%'],
  [0, 0, '0%'],
  [0, 5, '—'],
])(
  'formats %s → %s without inventing a percentage for an empty baseline',
  (previous, current, expected) => {
    expect(annualChange(previous, current)).toBe(expected);
  }
);
it('forms a copyable report with the same metrics, current-account date and explicit scope', () => {
  const report = AnnualGameReportResponse.initialize({
    years: [
      AnnualGameStatistics.initialize({ year: 2023, games: 7617 }),
      AnnualGameStatistics.initialize({ year: 2024, games: 10448 }),
      AnnualGameStatistics.initialize({ year: 2025, games: 15414, standaloneGames: 12 }),
    ],
    generatedAt: '2025-12-30T12:00:00Z',
    undatedEvents: 3,
  });
  const accounts = AccountStatisticsResponse.initialize({
    totalAccounts: 2883,
    activeAccounts: 600,
    generatedAt: '2026-01-03T00:00:00Z',
  });
  const text = annualReportText(report, accounts, i18n);
  expect(text).toContain('(2023 / 2024 / 2025)');
  expect(text).toContain('Event games played: 7617 / 10448 / 15414 📈 +48%');
  expect(text).toContain('Little Sparrow games outside events: 0 / 0 / 12 —');
  expect(text).toContain('Accounts in system: 2883');
  expect(text).toContain('Active accounts (last 30 days): 600');
  expect(text).toContain('Account figures as of 2026-01-03T00:00:00Z (UTC)');
  expect(text).toContain('Undated events excluded: 3');
  expect(text).toContain('The current year is incomplete.');
  expect(text).toContain('their round outcomes are unavailable here');
  const single = annualReportText(
    { ...report, years: [report.years[0]], undatedEvents: 0 },
    accounts,
    i18n
  );
  expect(single).toContain('Event games played: 7617\n');
  expect(single).not.toContain('Undated events excluded');
  expect(single).not.toContain('The current year is incomplete.');
});
