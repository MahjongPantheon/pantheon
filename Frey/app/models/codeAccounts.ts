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

import { createHash, randomBytes } from 'node:crypto';
import type {
  CodeAccountRegisterPayload,
  CodeAccountRegisterResponse,
  CodePhraseAuthorizePayload,
  AuthAuthorizeResponse,
  AuthRequestRegistrationPayload,
  AuthRequestRegistrationResponse,
  AuthApproveRegistrationPayload,
  AuthApproveRegistrationResponse,
} from 'tsclients/proto/frey.pb';
import type { Context } from '../context';
import type { Database } from '../database/db';
import { makeClientHash, makeHashes, verifyHash } from '../helpers/auth';
import { normalizeNickname } from './persons';
import {
  ActionNotAllowedError,
  DataMalformedError,
  ExistsError,
  InvalidInputError,
} from '../helpers/errors';
import { emailRe } from '../helpers/email';
import { calcPasswordStrength } from '../helpers/crypto';
import { sendSignupMail } from '../helpers/mailer';
import { env } from '../helpers/env';
import { getPersonalInfoCacheKey } from '../helpers/cache/schema';
import { assertEmailAvailable } from '../helpers/accountEmail';

const tokenHash = (value: string) => createHash('sha256').update(value).digest('hex');
const uniqueViolation = (error: unknown) =>
  typeof error === 'object' && error !== null && 'code' in error && error.code === '23505';

export async function registerCodeAccount(
  db: Database,
  payload: CodeAccountRegisterPayload
): Promise<CodeAccountRegisterResponse> {
  const username = normalizeNickname(payload.username);
  if (!username) throw new InvalidInputError('Choose a username other than NoName');
  const secret = randomBytes(9).toString('hex');
  const password = secret.slice(0, 5) + '-' + secret.slice(5);
  const hashes = await makeHashes(password);
  try {
    const person = await db
      .insertInto('person')
      .values({
        email: 'code-' + randomBytes(16).toString('hex') + '@accounts.invalid',
        title: username,
        nickname: username,
        auth_salt: hashes.salt,
        auth_hash: hashes.hash,
        code_account: true,
        country: '',
        disabled: 0,
        last_login: new Date().toISOString(),
      })
      .returning('id')
      .executeTakeFirstOrThrow();
    return {
      personId: person.id,
      authToken: hashes.clientHash,
      passphrase: `CID${person.id}-${password}`,
    };
  } catch (error) {
    if (uniqueViolation(error)) throw new ExistsError('Username is already taken');
    throw error;
  }
}

export async function authorizeCodePhrase(
  db: Database,
  payload: CodePhraseAuthorizePayload
): Promise<AuthAuthorizeResponse> {
  const parsed = /^CID([1-9]\d{0,9})-([a-f0-9]{5}-[a-f0-9]{13})$/.exec(payload.passphrase.trim());
  const personId = parsed ? Number(parsed[1]) : 0;
  if (!parsed || personId > 2_147_483_647) throw new InvalidInputError('Invalid code phrase');
  const person = await db
    .selectFrom('person')
    .where('id', '=', personId)
    .where('code_account', '=', true)
    .where('disabled', '=', 0)
    .select(['id', 'auth_salt', 'auth_hash'])
    .executeTakeFirst();
  if (!person) throw new InvalidInputError('Invalid code phrase');
  const authToken = makeClientHash(parsed[2], person.auth_salt);
  await verifyHash(authToken, person.auth_hash);
  await db
    .updateTable('person')
    .set({ last_login: new Date().toISOString() })
    .where('id', '=', person.id)
    .execute();
  return { personId: person.id, authToken };
}

export async function requestAccountUpgrade(
  context: Context,
  payload: AuthRequestRegistrationPayload
): Promise<AuthRequestRegistrationResponse> {
  if (!context.personId || context.personId <= 0 || !context.authToken)
    throw new ActionNotAllowedError('Authentication required');
  const email = payload.email.trim().toLowerCase();
  const title = payload.title.trim();
  if (!emailRe.test(email) || email.endsWith('@accounts.invalid'))
    throw new DataMalformedError('Email address is malformed');
  if (!title) throw new InvalidInputError('Title is required');
  if (calcPasswordStrength(payload.password) < 14)
    throw new InvalidInputError('Password is too weak');
  const hashes = await makeHashes(payload.password);
  const approvalCode = randomBytes(32).toString('hex');
  await context.db.transaction().execute(async (db) => {
    const person = await db
      .selectFrom('person')
      .select(['auth_hash', 'code_account', 'disabled'])
      .where('id', '=', context.personId!)
      .forUpdate()
      .executeTakeFirst();
    if (!person?.code_account || person.disabled)
      throw new ActionNotAllowedError('A code-phrase account is required');
    await verifyHash(context.authToken!, person.auth_hash);
    await assertEmailAvailable(db, email);
    const pending = {
      person_id: context.personId!,
      approval_hash: tokenHash(approvalCode),
      expires_at: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
      email,
      title,
      auth_hash: hashes.hash,
      auth_salt: hashes.salt,
      original_auth_hash: person.auth_hash,
    };
    await db
      .insertInto('account_upgrade')
      .values(pending)
      .onConflict((conflict) => conflict.column('person_id').doUpdateSet(pending))
      .execute();
  });
  if (env.development) return { approvalCode };
  await sendSignupMail(email, '/profile/complete/confirm/' + approvalCode);
  return { approvalCode: '' };
}

export async function approveAccountUpgrade(
  context: Context,
  payload: AuthApproveRegistrationPayload
): Promise<AuthApproveRegistrationResponse> {
  if (!/^[a-f0-9]{64}$/.test(payload.approvalCode))
    throw new InvalidInputError('Approval code is invalid');
  try {
    const personId = await context.db.transaction().execute(async (db) => {
      // Lock the account first, matching requestAccountUpgrade's lock order.
      const request = await db
        .selectFrom('account_upgrade')
        .select('person_id')
        .where('approval_hash', '=', tokenHash(payload.approvalCode))
        .executeTakeFirst();
      if (!request) throw new InvalidInputError('Approval code is invalid');
      const person = await db
        .selectFrom('person')
        .select(['auth_hash', 'code_account', 'disabled'])
        .where('id', '=', request.person_id)
        .forUpdate()
        .executeTakeFirst();
      const pending = await db
        .selectFrom('account_upgrade')
        .selectAll()
        .where('person_id', '=', request.person_id)
        .where('approval_hash', '=', tokenHash(payload.approvalCode))
        .where('expires_at', '>', new Date().toISOString())
        .forUpdate()
        .executeTakeFirst();
      if (
        !person?.code_account ||
        person.disabled ||
        !pending ||
        person.auth_hash !== pending.original_auth_hash
      )
        throw new InvalidInputError('Approval code is invalid');
      await assertEmailAvailable(db, pending.email);
      await db
        .updateTable('person')
        .set({
          email: pending.email,
          title: pending.title,
          auth_salt: pending.auth_salt,
          auth_hash: pending.auth_hash,
          code_account: false,
          auth_reset_token: null,
          auth_reset_expires_at: null,
          last_update: new Date().toISOString(),
        })
        .where('id', '=', request.person_id)
        .execute();
      await db.deleteFrom('account_upgrade').where('person_id', '=', request.person_id).execute();
      return request.person_id;
    });
    await context.redisClient.remove(getPersonalInfoCacheKey(personId));
    return { personId };
  } catch (error) {
    if (uniqueViolation(error)) throw new ExistsError('Email is already registered');
    throw error;
  }
}
