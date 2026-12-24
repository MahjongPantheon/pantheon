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

import { parseArgs } from 'node:util';
import { BenchmarkError } from './errors';

export type Account = { personId: number; authToken: string };

export function accountsFromJson(value: unknown, count: number): Account[] {
  if (!Array.isArray(value) || value.length < count)
    throw new BenchmarkError(`Accounts file must contain at least ${count} accounts`);
  const accounts = value.slice(0, count) as Account[];
  if (
    accounts.some(
      (account) =>
        !account ||
        !Number.isSafeInteger(account.personId) ||
        account.personId <= 0 ||
        typeof account.authToken !== 'string' ||
        !account.authToken.length
    ) ||
    new Set(accounts.map((account) => account.personId)).size !== count
  )
    throw new BenchmarkError(
      'Each bot needs a distinct positive personId and a nonempty authToken'
    );
  return accounts;
}

export function parseConfig(args: string[]) {
  const { values } = parseArgs({
    args,
    options: {
      help: { type: 'boolean', short: 'h' },
      bots: { type: 'string', default: '4' },
      url: { type: 'string', default: 'http://njord.pantheon.local' },
      accounts: { type: 'string' },
      'create-accounts': { type: 'string' },
      'frey-url': { type: 'string', default: 'http://frey.pantheon.local' },
      lobby: { type: 'string', default: '0' },
      duration: { type: 'string', default: '300' },
      sessions: { type: 'string', default: '0' },
      'think-min-ms': { type: 'string', default: '500' },
      'think-max-ms': { type: 'string', default: '2000' },
      'ramp-ms': { type: 'string', default: '100' },
      'drain-seconds': { type: 'string', default: '1800' },
      'timeout-seconds': { type: 'string', default: '120' },
      'report-seconds': { type: 'string', default: '10' },
      output: { type: 'string' },
    },
  });
  function integer(name: keyof typeof values, minimum: number) {
    const number = Number(values[name]);
    if (!Number.isSafeInteger(number) || number < minimum)
      throw new Error(`--${name} must be an integer >= ${minimum}`);
    return number;
  }
  const config = {
    help: values.help,
    bots: integer('bots', 4),
    url: values.url,
    accounts: values.accounts,
    createAccounts: values['create-accounts'],
    freyUrl: values['frey-url'],
    lobby: integer('lobby', 0),
    durationMs: integer('duration', 1) * 1000,
    sessions: integer('sessions', 0),
    thinkMinMs: integer('think-min-ms', 0),
    thinkMaxMs: integer('think-max-ms', 0),
    rampMs: integer('ramp-ms', 0),
    drainMs: integer('drain-seconds', 0) * 1000,
    timeoutMs: integer('timeout-seconds', 1) * 1000,
    reportMs: integer('report-seconds', 1) * 1000,
    output: values.output,
  };
  if (config.bots % 4) throw new Error('--bots must be a multiple of four');
  if (config.thinkMinMs > config.thinkMaxMs)
    throw new Error('--think-min-ms must not exceed --think-max-ms');
  if (!config.help && !!config.accounts === !!config.createAccounts)
    throw new Error('Choose --accounts FILE or --create-accounts FILE');
  for (const url of [config.url, config.freyUrl]) {
    if (!['http:', 'https:'].includes(new URL(url).protocol))
      throw new Error('Server URLs must use HTTP or HTTPS');
  }
  return config;
}

export type Config = ReturnType<typeof parseConfig>;
