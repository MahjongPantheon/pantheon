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

import type { AnnualGameReportResponse, AnnualGameStatistics } from 'tsclients/proto/mimir.pb';
import type { AccountStatisticsResponse } from 'tsclients/proto/frey.pb';
type Translator = { _t(text: string, substitutions?: Array<string | number>): string };
export type AnnualMetric = {
  key: Exclude<keyof AnnualGameStatistics, 'year'>;
  label: string;
  detail?: boolean;
};
export function annualMetrics(i18n: Translator): AnnualMetric[] {
  return [
    { key: 'events', label: i18n._t('Events started') },
    { key: 'tournaments', label: i18n._t('Of which tournaments'), detail: true },
    { key: 'onlineEvents', label: i18n._t('Of which online events'), detail: true },
    { key: 'games', label: i18n._t('Event games played') },
    { key: 'standaloneGames', label: i18n._t('Little Sparrow games outside events') },
    { key: 'rounds', label: i18n._t('Rounds in event games') },
    { key: 'chombo', label: i18n._t('Chombo'), detail: true },
    { key: 'draws', label: i18n._t('Draws'), detail: true },
    { key: 'abortive', label: i18n._t('Abortive draws'), detail: true },
    { key: 'multiron', label: i18n._t('Double/triple ron'), detail: true },
    { key: 'nagashi', label: i18n._t('Nagashi mangan'), detail: true },
    { key: 'ron', label: i18n._t('Ron'), detail: true },
    { key: 'tsumo', label: i18n._t('Tsumo'), detail: true },
  ];
}

export function annualChange(previous: number, current: number): string {
  if (!previous) return current ? '—' : '0%';
  const change = Math.round(((current - previous) / previous) * 100);
  return `${change > 0 ? '+' : ''}${change}%`;
}

export function annualReportText(
  report: AnnualGameReportResponse,
  accounts: AccountStatisticsResponse,
  i18n: Translator
) {
  const years = report.years;
  const lines = [`(${years.map((year) => year.year).join(' / ')})`, ''];
  for (const { key, label, detail } of annualMetrics(i18n)) {
    if (key === 'rounds') lines.push('');
    const previous = years.at(-2)?.[key];
    const latest = years.at(-1)?.[key] ?? 0;
    const change = previous === undefined ? '' : annualChange(previous, latest);
    const arrow =
      !change || change === '—' ? '' : latest > previous! ? '📈 ' : latest < previous! ? '📉 ' : '';
    lines.push(
      `${detail ? '- ' : ''}${label}: ${years.map((year) => year[key]).join(' / ')}${change ? ` ${arrow}${change}` : ''}`
    );
  }
  lines.push(
    '',
    `${i18n._t('Accounts in system')}: ${accounts.totalAccounts}`,
    `${i18n._t('Active accounts (last 30 days)')}: ${accounts.activeAccounts}`,
    i18n._t('Account figures as of %1 (UTC)', [accounts.generatedAt]),
    '',
    i18n._t('Games and their rounds are counted by the year the event game finished, in UTC.'),
    i18n._t(
      'Events use their saved start date or their first started game. Undated events are excluded.'
    ),
    i18n._t(
      'Little Sparrow games outside events are counted separately; their round outcomes are unavailable here.'
    )
  );
  if (report.undatedEvents)
    lines.push(i18n._t('Undated events excluded: %1', [report.undatedEvents]));
  if (years.some((year) => year.year === new Date(report.generatedAt).getUTCFullYear()))
    lines.push(
      i18n._t('The current year is incomplete. Figures generated at %1 (UTC).', [
        report.generatedAt,
      ])
    );
  return lines.join('\n');
}
