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

import { open, readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { ApproveRegistration, Authorize, RequestRegistration } from 'tsclients/proto/frey.pb';
import type { ClientConfiguration } from 'twirpscript';
import { accountsFromJson, type Account, type Config } from './config';
import { BenchmarkError, fileFailure, networkFailure } from './errors';

async function freyRequest<T>(method: string, request: () => Promise<T>) {
  try {
    return await request();
  } catch (error) {
    if (error instanceof BenchmarkError) throw error;
    throw new BenchmarkError(
      `Frey ${method} failed. Check --frey-url and the Frey service logs; server response details were omitted.`,
      { cause: error }
    );
  }
}

export async function loadAccounts(config: Config): Promise<Account[]> {
  if (config.accounts) {
    const contents = await readFile(config.accounts, 'utf8').catch((error: unknown) => {
      throw fileFailure('read accounts', config.accounts!, error);
    });
    let parsed: unknown;
    try {
      parsed = JSON.parse(contents);
    } catch {
      throw new BenchmarkError(
        `Accounts file ${JSON.stringify(config.accounts)} is not valid JSON (contents omitted).`
      );
    }
    return accountsFromJson(parsed, config.bots);
  }
  if (!new URL(config.freyUrl).hostname.endsWith('.pantheon.local'))
    throw new BenchmarkError('--create-accounts requires a development .pantheon.local Frey URL');
  // Reserve a new private file before creating anything. Never overwrite credentials.
  const file = await open(config.createAccounts!, 'wx', 0o600).catch((error: unknown) => {
    throw fileFailure('create accounts', config.createAccounts!, error);
  });
  const accounts: Account[] = [];
  const client: ClientConfiguration = {
    baseURL: config.freyUrl,
    prefix: '/v2',
    rpcTransport: async (url, options) => {
      const response = await fetch(url, { ...options, signal: AbortSignal.timeout(30_000) }).catch(
        (error: unknown) => {
          throw new BenchmarkError(
            `Frey request failed: ${networkFailure(error)}. Check --frey-url.`,
            { cause: error }
          );
        }
      );
      if (!response.ok)
        throw new BenchmarkError(
          `Frey returned HTTP ${response.status}. Check --frey-url and the Frey service logs (response body omitted).`
        );
      return response;
    },
  };
  try {
    for (let i = 0; i < config.bots; i++) {
      const email = `njord-bench-${randomUUID()}@test.com`;
      const password = randomUUID();
      const pending = await freyRequest('RequestRegistration', () =>
        RequestRegistration({ email, password, title: `Benchmark bot ${i + 1}` }, client)
      );
      if (!pending.approvalCode)
        throw new BenchmarkError(
          'Frey RequestRegistration did not return a development approval code. Check that --frey-url points to development Frey.'
        );
      await freyRequest('ApproveRegistration', () =>
        ApproveRegistration({ approvalCode: pending.approvalCode }, client)
      );
      accounts.push(await freyRequest('Authorize', () => Authorize({ email, password }, client)));
      const data = Buffer.from(`${JSON.stringify(accounts, null, 2)}\n`);
      await file.write(data, 0, data.length, 0).catch((error: unknown) => {
        throw fileFailure('write accounts', config.createAccounts!, error);
      });
      await file.truncate(data.length).catch((error: unknown) => {
        throw fileFailure('write accounts', config.createAccounts!, error);
      });
      if ((i + 1) % 10 === 0) console.error(`Prepared ${i + 1}/${config.bots} accounts`);
    }
  } finally {
    await file.close();
  }
  return accountsFromJson(accounts, config.bots);
}
