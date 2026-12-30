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

import { useContext, useEffect, useState } from 'react';
import {
  Alert,
  Button,
  Container,
  CopyButton,
  Group,
  Loader,
  Stack,
  Table,
  Text,
  Textarea,
  Title,
} from '@mantine/core';
import { Redirect } from 'wouter';
import type { AnnualGameReportResponse } from 'tsclients/proto/mimir.pb';
import type { AccountStatisticsResponse } from 'tsclients/proto/frey.pb';
import { authCtx, PrivilegesLevel } from '../hooks/auth';
import { useApi } from '../hooks/api';
import { useI18n } from '../hooks/i18n';
import { usePageTitle } from '../hooks/pageTitle';
import { NumberInput } from '../components/NumberInput';
import { annualChange, annualMetrics, annualReportText } from '../helpers/annualReport';

export function AnnualReport() {
  const api = useApi();
  const i18n = useI18n();
  const { privilegesLevel, privilegesLoading } = useContext(authCtx);
  const currentYear = new Date().getUTCFullYear();
  const [startYear, setStartYear] = useState<number | ''>(currentYear - 2);
  const [endYear, setEndYear] = useState<number | ''>(currentYear);
  const [request, setRequest] = useState({ startYear: currentYear - 2, endYear: currentYear });
  const [result, setResult] = useState<{
    report: AnnualGameReportResponse;
    accounts: AccountStatisticsResponse;
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  usePageTitle(i18n._t('Annual report'));
  const allowed = !privilegesLoading && privilegesLevel === PrivilegesLevel.SUPERADMIN;
  useEffect(() => {
    if (!allowed) return;
    let cancelled = false;
    setLoading(true);
    setError('');
    setResult(null);
    void Promise.all([
      api.getAnnualGameReport(request.startYear, request.endYear),
      api.getAccountStatistics(),
    ])
      .then(([report, accounts]) => {
        if (!cancelled) setResult({ report, accounts });
      })
      .catch((cause: Error & { msg?: string }) => {
        const message = [cause.message, cause.msg].find((value) => Boolean(value));
        if (!cancelled) setError(message ?? i18n._t('Error has occurred'));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [api, allowed, request, i18n]);
  if (privilegesLoading) return <Loader aria-label={i18n._t('Loading...')} />;
  if (!allowed) return <Redirect to='/' />;
  const valid =
    startYear !== '' &&
    endYear !== '' &&
    startYear >= 2000 &&
    endYear <= currentYear &&
    endYear >= startYear &&
    endYear - startYear < 10;
  const text = result ? annualReportText(result.report, result.accounts, i18n) : '';
  return (
    <Container data-testid='forseti-annual-report-page'>
      <Stack>
        <Title order={2}>{i18n._t('Annual report')}</Title>
        <Group align='end'>
          <NumberInput
            label={i18n._t('First year')}
            value={startYear}
            onChange={setStartYear}
            min={2000}
            max={currentYear}
            disabled={loading}
            data-testid='annual-first-year'
          />
          <NumberInput
            label={i18n._t('Last year')}
            value={endYear}
            onChange={setEndYear}
            min={2000}
            max={currentYear}
            disabled={loading}
            data-testid='annual-last-year'
          />
          <Button
            loading={loading}
            disabled={!valid}
            onClick={() => valid && setRequest({ startYear, endYear })}
            data-testid='annual-generate'
          >
            {i18n._t('Generate report')}
          </Button>
        </Group>
        <Text size='sm' c='dimmed'>
          {i18n._t(
            'Select up to 10 calendar years. Changes compare the last two selected years; a dash means there is no nonzero baseline.'
          )}
        </Text>
        {loading && <Loader aria-label={i18n._t('Loading...')} />}
        {!!error && (
          <Alert color='red' role='alert'>
            {error}
          </Alert>
        )}
        {result && (
          <>
            {result.report.years.some((year) => year.year === currentYear) && (
              <Alert color='yellow'>
                {i18n._t('The current year is incomplete. Figures generated at %1 (UTC).', [
                  result.report.generatedAt,
                ])}
              </Alert>
            )}
            <Table.ScrollContainer minWidth={500}>
              <Table striped withTableBorder>
                <Table.Thead>
                  <Table.Tr>
                    <Table.Th>{i18n._t('Metric')}</Table.Th>
                    {result.report.years.map((year) => (
                      <Table.Th key={year.year}>{year.year}</Table.Th>
                    ))}
                    <Table.Th>{i18n._t('Change')}</Table.Th>
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {annualMetrics(i18n).map(({ key, label, detail }) => (
                    <Table.Tr key={key}>
                      <Table.Td fw={detail ? 400 : 600}>{detail ? `— ${label}` : label}</Table.Td>
                      {result.report.years.map((year) => (
                        <Table.Td key={year.year}>{year[key]}</Table.Td>
                      ))}
                      <Table.Td>
                        {result.report.years.length < 2
                          ? '—'
                          : annualChange(
                              result.report.years.at(-2)![key],
                              result.report.years.at(-1)![key]
                            )}
                      </Table.Td>
                    </Table.Tr>
                  ))}
                </Table.Tbody>
              </Table>
            </Table.ScrollContainer>
            <Text>
              {i18n._t('Accounts in system')}: {result.accounts.totalAccounts} ·{' '}
              {i18n._t('Active accounts (last 30 days)')}: {result.accounts.activeAccounts}
            </Text>
            <Text size='sm' c='dimmed'>
              {i18n._t('Account figures as of %1 (UTC)', [result.accounts.generatedAt])}
            </Text>
            <Text size='sm'>
              {i18n._t(
                'Account figures are current, not historical year-end snapshots. Totals exclude tournament bots; activity counts enabled accounts that logged in within the last 30 days.'
              )}
            </Text>
            {!!result.report.undatedEvents && (
              <Alert color='yellow'>
                {i18n._t('Undated events excluded: %1', [result.report.undatedEvents])}
              </Alert>
            )}
            <CopyButton value={text}>
              {({ copied, copy }) => (
                <Button onClick={copy} data-testid='annual-copy'>
                  {copied ? i18n._t('Copied') : i18n._t('Copy report')}
                </Button>
              )}
            </CopyButton>
            <Textarea
              label={i18n._t('Report text')}
              value={text}
              readOnly
              autosize
              minRows={12}
              maxRows={32}
              styles={{ input: { fontFamily: 'monospace' } }}
              data-testid='annual-report-text'
            />
          </>
        )}
      </Stack>
    </Container>
  );
}
