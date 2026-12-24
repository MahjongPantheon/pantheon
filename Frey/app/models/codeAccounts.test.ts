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

import { randomBytes } from 'node:crypto';
import { sql } from 'kysely';
import { vi } from 'vitest';
import { createDbConstructor } from '../database/db';
import { RedisClientMock } from '../helpers/cache/RedisClient';
import type { Context } from '../context';
import { env } from '../helpers/env';
import { sendSignupMail } from '../helpers/mailer';
import { authorize, me, quickAuthorize } from './auth';
import { findByTitle, getPersonalInfo } from './persons';
import {
  registerCodeAccount,
  authorizeCodePhrase,
  requestAccountUpgrade,
  approveAccountUpgrade,
} from './codeAccounts';

vi.mock('../helpers/mailer', () => ({
  sendSignupMail: vi.fn(),
  sendPasswordRecovery: vi.fn(),
  sendAlreadyRegisteredMail: vi.fn(),
}));

const db = createDbConstructor(true)();
const owned: number[] = [];
let redis: RedisClientMock;
const username = () => 'C' + randomBytes(5).toString('hex');
const password = 'Full-account-password-123!';
const context = (personId: number | null = null, authToken: string | null = null): Context => ({
  db,
  redisClient: redis,
  personId,
  authToken,
  currentEventId: null,
  locale: 'en',
  isInternalQuery: false,
});
async function create(name = username()) {
  const account = await registerCodeAccount(db, { username: name });
  owned.push(account.personId);
  return account;
}
const upgrade = (
  account: { personId: number; authToken: string },
  email = username() + '@example.test'
) =>
  requestAccountUpgrade(context(account.personId, account.authToken), {
    email,
    title: 'Full ' + account.personId,
    password,
  });

beforeEach(() => {
  redis = new RedisClientMock();
  vi.clearAllMocks();
});
afterAll(async () => {
  if (owned.length) await db.deleteFrom('person').where('id', 'in', owned).execute();
  await db.destroy();
});

it('creates an indexed code account with a unique mock email and a one-time phrase using the normal authorization hashes', async () => {
  const account = await create();
  expect(account.passphrase).toMatch(
    new RegExp(`^CID${account.personId}-[a-f0-9]{5}-[a-f0-9]{13}$`)
  );
  const row = await db
    .selectFrom('person')
    .selectAll()
    .where('id', '=', account.personId)
    .executeTakeFirstOrThrow();
  expect(row.code_account).toBe(true);
  expect(row.email).toMatch(/^code-[a-f0-9]{32}@accounts\.invalid$/);
  expect(row.nickname).toBe(row.title);
  expect(JSON.stringify(row)).not.toContain(account.passphrase);
  expect(await authorizeCodePhrase(db, { passphrase: account.passphrase })).toEqual({
    personId: account.personId,
    authToken: account.authToken,
  });
  expect(await quickAuthorize(db, redis, account)).toEqual({ authSuccess: true });
  expect(await me(db, redis, context(account.personId, account.authToken))).toMatchObject({
    personId: account.personId,
    codeAccount: true,
  });
  const indexes = await sql<{
    indexdef: string;
  }>`select indexdef from pg_indexes where tablename = 'person' and indexname = 'person_code_account'`.execute(
    db
  );
  expect(indexes.rows[0].indexdef).toContain('(code_account)');
});

it('claims usernames atomically, ignoring case', async () => {
  const name = username();
  const results = await Promise.allSettled([create(name), create(name.toLowerCase())]);
  expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
  expect(results.find((result) => result.status === 'rejected')).toMatchObject({
    reason: { code: 'already_exists' },
  });
});

it.each(['', 'NoName', 'noname', '1234567890123', 'bad\nname'])(
  'rejects invalid usernames: %s',
  async (name) => {
    await expect(create(name)).rejects.toThrow();
  }
);

it.each([
  '',
  'CID0-12345-123456789abcd',
  'CID9999999999-12345-123456789abcd',
  'CID123-no-password',
])('rejects malformed or out-of-range code phrases', async (passphrase) => {
  await expect(authorizeCodePhrase(db, { passphrase })).rejects.toMatchObject({
    msg: expect.stringContaining('Invalid code phrase'),
  });
});

it('rejects unknown, incorrect, disabled and fully registered account phrases', async () => {
  const account = await create();
  await expect(
    authorizeCodePhrase(db, { passphrase: 'CID2147483647-12345-123456789abcd' })
  ).rejects.toMatchObject({ msg: expect.stringContaining('Invalid code phrase') });
  const wrong = account.passphrase.slice(0, -1) + (account.passphrase.endsWith('0') ? '1' : '0');
  await expect(authorizeCodePhrase(db, { passphrase: wrong })).rejects.toMatchObject({
    msg: expect.stringContaining('Password check failed'),
  });
  await db.updateTable('person').set({ disabled: 1 }).where('id', '=', account.personId).execute();
  await expect(authorizeCodePhrase(db, { passphrase: account.passphrase })).rejects.toMatchObject({
    msg: expect.stringContaining('Invalid code phrase'),
  });
  await db
    .updateTable('person')
    .set({ disabled: 0, code_account: false })
    .where('id', '=', account.personId)
    .execute();
  await expect(authorizeCodePhrase(db, { passphrase: account.passphrase })).rejects.toMatchObject({
    msg: expect.stringContaining('Invalid code phrase'),
  });
});

it('excludes code accounts from offline search and exposes the account flag for direct-ID filters', async () => {
  const name = username();
  const account = await create(name);
  expect((await findByTitle(db, { query: name })).people).toEqual([]);
  expect((await findByTitle(db, { query: name, includeCodeAccounts: true })).people).toMatchObject([
    { id: account.personId },
  ]);
  expect(
    (await getPersonalInfo(db, redis, { ids: [account.personId] }, context())).people
  ).toMatchObject([{ id: account.personId, codeAccount: true }]);
});

it('upgrades the existing ID only after confirmation, preserving the wallet, characters and nickname, and invalidating old login credentials', async () => {
  const account = await create();
  await db
    .insertInto('online_rating')
    .values({
      person_id: account.personId,
      points: 456000,
      rank: 'ADVANCED',
      coins: 12345,
      owned_characters: ['female1', 'female2', 'female7'],
      selected_character: 'female7',
      gems: 19,
    })
    .execute();
  const before = await db
    .selectFrom('online_rating')
    .selectAll()
    .where('person_id', '=', account.personId)
    .executeTakeFirstOrThrow();
  const email = username().toLowerCase() + '@example.test';
  const { approvalCode } = await upgrade(account, email);
  expect(await authorizeCodePhrase(db, { passphrase: account.passphrase })).toMatchObject({
    personId: account.personId,
  });
  await expect(authorize(db, { email, password })).rejects.toMatchObject({
    msg: expect.stringContaining('Person not found'),
  });
  const pending = await db
    .selectFrom('account_upgrade')
    .selectAll()
    .where('person_id', '=', account.personId)
    .executeTakeFirstOrThrow();
  expect(pending.approval_hash).not.toBe(approvalCode);
  expect(await approveAccountUpgrade(context(), { approvalCode })).toEqual({
    personId: account.personId,
  });
  expect(await authorize(db, { email, password })).toMatchObject({ personId: account.personId });
  expect(
    await db
      .selectFrom('online_rating')
      .selectAll()
      .where('person_id', '=', account.personId)
      .executeTakeFirstOrThrow()
  ).toEqual(before);
  expect(
    await db
      .selectFrom('person')
      .select(['email', 'code_account', 'nickname'])
      .where('id', '=', account.personId)
      .executeTakeFirstOrThrow()
  ).toMatchObject({ email, code_account: false, nickname: expect.any(String) });
  await expect(authorizeCodePhrase(db, { passphrase: account.passphrase })).rejects.toMatchObject({
    msg: expect.stringContaining('Invalid code phrase'),
  });
  await expect(quickAuthorize(db, redis, account)).rejects.toMatchObject({
    msg: expect.stringContaining('Password check failed'),
  });
  await expect(approveAccountUpgrade(context(), { approvalCode })).rejects.toMatchObject({
    msg: expect.stringContaining('Approval code is invalid'),
  });
});

it('requires the current account credentials, a real unused email, a title and a strong password', async () => {
  const account = await create();
  await expect(upgrade({ personId: account.personId, authToken: '' })).rejects.toMatchObject({
    msg: expect.stringContaining('Authentication required'),
  });
  await expect(upgrade({ personId: account.personId, authToken: 'wrong' })).rejects.toMatchObject({
    msg: expect.stringContaining('Password check failed'),
  });
  const payload = { email: username() + '@example.test', title: 'Full title', password };
  for (const patch of [
    { email: 'bad' },
    { email: 'x@accounts.invalid' },
    { title: '' },
    { password: 'a' },
  ])
    await expect(
      requestAccountUpgrade(context(account.personId, account.authToken), { ...payload, ...patch })
    ).rejects.toThrow();
  await db
    .updateTable('person')
    .set({ code_account: false })
    .where('id', '=', account.personId)
    .execute();
  await expect(upgrade(account)).rejects.toMatchObject({
    msg: expect.stringContaining('A code-phrase account is required'),
  });
});

it('rejects an email already in Frey, including one claimed after the upgrade was requested, without merging accounts', async () => {
  const account = await create();
  const other = await create();
  const email = username().toLowerCase() + '@example.test';
  const { approvalCode } = await upgrade(account, email);
  await db
    .updateTable('person')
    .set({ email, code_account: false })
    .where('id', '=', other.personId)
    .execute();
  await expect(upgrade(account, email.toUpperCase())).rejects.toMatchObject({
    msg: expect.stringContaining('Email is already registered'),
  });
  await expect(approveAccountUpgrade(context(), { approvalCode })).rejects.toMatchObject({
    msg: expect.stringContaining('Email is already registered'),
  });
  expect(await authorizeCodePhrase(db, { passphrase: account.passphrase })).toMatchObject({
    personId: account.personId,
  });
  expect(await db.selectFrom('person').select('id').where('email', '=', email).execute()).toEqual([
    { id: other.personId },
  ]);
});

it('expires links, invalidates superseded links and consumes successful confirmations atomically', async () => {
  const account = await create();
  const first = await upgrade(account);
  const second = await upgrade(account);
  await expect(approveAccountUpgrade(context(), first)).rejects.toMatchObject({
    msg: expect.stringContaining('Approval code is invalid'),
  });
  await db
    .updateTable('account_upgrade')
    .set({ expires_at: new Date(Date.now() - 1000).toISOString() })
    .where('person_id', '=', account.personId)
    .execute();
  await expect(approveAccountUpgrade(context(), second)).rejects.toMatchObject({
    msg: expect.stringContaining('Approval code is invalid'),
  });
  const third = await upgrade(account);
  const outcomes = await Promise.allSettled([
    approveAccountUpgrade(context(), third),
    approveAccountUpgrade(context(), third),
  ]);
  expect(outcomes.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
  await expect(approveAccountUpgrade(context(), { approvalCode: 'bad' })).rejects.toMatchObject({
    msg: expect.stringContaining('Approval code is invalid'),
  });
});

it('sends a confirmation email on the dedicated upgrade path without returning the production token', async () => {
  const account = await create();
  const development = env.development;
  try {
    env.development = false;
    expect(await upgrade(account)).toEqual({ approvalCode: '' });
    expect(sendSignupMail).toHaveBeenCalledWith(
      expect.any(String),
      expect.stringMatching(/^\/profile\/complete\/confirm\/[a-f0-9]{64}$/)
    );
  } finally {
    env.development = development;
  }
});

it('allows only one concurrent account upgrade to claim the same unused email', async () => {
  const first = await create();
  const second = await create();
  const email = username().toLowerCase() + '@example.test';
  const requests = await Promise.all([upgrade(first, email), upgrade(second, email)]);
  const confirmations = await Promise.allSettled(
    requests.map((request) => approveAccountUpgrade(context(), request))
  );
  expect(confirmations.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
  expect(confirmations.find((result) => result.status === 'rejected')).toMatchObject({
    reason: { code: 'already_exists' },
  });
  expect(
    await db.selectFrom('person').select('id').where('email', '=', email).execute()
  ).toHaveLength(1);
});
