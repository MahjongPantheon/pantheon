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

import { randomBytes, createHash } from 'node:crypto';
import {
  AuthApproveRegistrationPayload,
  AuthApproveRegistrationResponse,
  AuthApproveResetPasswordPayload,
  AuthApproveResetPasswordResponse,
  AuthAuthorizePayload,
  AuthAuthorizeResponse,
  AuthChangePasswordPayload,
  AuthChangePasswordResponse,
  AuthMeResponse,
  AuthQuickAuthorizePayload,
  AuthQuickAuthorizeResponse,
  AuthRequestRegistrationPayload,
  AuthRequestRegistrationResponse,
  AuthRequestResetPasswordPayload,
  AuthRequestResetPasswordResponse,
} from 'tsclients/proto/frey.pb';
import { makeClientHash, makeHashes, verifyHash } from '../helpers/auth';
import { Database } from '../database/db';
import { emailRe } from '../helpers/email';
import { calcPasswordStrength } from '../helpers/crypto';
import { sendAlreadyRegisteredMail, sendPasswordRecovery, sendSignupMail } from '../helpers/mailer';
import { Context } from '../context';
import { getCachedPersonalData } from '../helpers/cache/personalData';
import { IRedisClient } from '../helpers/cache/RedisClient';
import { getPersonalInfoCacheKey } from '../helpers/cache/schema';

import {
  ActionNotAllowedError,
  DataMalformedError,
  ExistsError,
  InvalidInputError,
  NotFoundError,
} from '../helpers/errors';
import { env } from '../helpers/env';
import { assertEmailAvailable } from '../helpers/accountEmail';

export async function authorize(
  db: Database,
  payload: AuthAuthorizePayload
): Promise<AuthAuthorizeResponse> {
  const personData = await db
    .selectFrom('person')
    .where('email', '=', payload.email)
    .select(['auth_salt', 'auth_hash', 'id'])
    .execute();

  if (personData.length === 0) {
    throw new NotFoundError('Person not found in database');
  }

  const authToken = makeClientHash(payload.password, personData[0].auth_salt);
  await verifyHash(authToken, personData[0].auth_hash);

  await db
    .updateTable('person')
    .set({ last_login: new Date().toISOString() })
    .where('id', '=', personData[0].id)
    .execute();

  return { personId: personData[0].id, authToken };
}

export async function approveRegistration(
  database: Database,
  payload: AuthApproveRegistrationPayload
): Promise<AuthApproveRegistrationResponse> {
  return database.transaction().execute(async (db) => {
    const regData = await db
      .selectFrom('registrant')
      .where('approval_code', '=', payload.approvalCode)
      .selectAll()
      .forUpdate()
      .execute();

    if (regData.length === 0) {
      throw new InvalidInputError('Approval code is invalid');
    }

    await assertEmailAvailable(db, regData[0].email);

    const ret = await db
      .insertInto('person')
      .values({
        email: regData[0].email,
        auth_salt: regData[0].auth_salt,
        auth_hash: regData[0].auth_hash,
        title: regData[0].title,
        disabled: 0,
        country: '',
      })
      .returning('id')
      .execute();

    await db.deleteFrom('registrant').where('approval_code', '=', payload.approvalCode).execute();

    return { personId: ret[0].id };
  });
}

export async function approveResetPassword(
  db: Database,
  redisClient: IRedisClient,
  payload: AuthApproveResetPasswordPayload
): Promise<AuthApproveResetPasswordResponse> {
  const regData = await db
    .selectFrom('person')
    .where('email', '=', payload.email)
    .selectAll()
    .execute();

  if (regData.length === 0) {
    throw new NotFoundError('Email is not known to the system');
  }

  const tokenHash = createHash('sha256').update(payload.resetToken).digest('hex');
  if (
    !payload.resetToken ||
    regData[0].auth_reset_token !== tokenHash ||
    !regData[0].auth_reset_expires_at ||
    new Date(regData[0].auth_reset_expires_at).getTime() <= Date.now()
  ) {
    throw new InvalidInputError('Password reset approval code is incorrect.');
  }

  const newPassword = randomBytes(18).toString('base64url');
  const tokens = await makeHashes(newPassword);

  // Consume the token with the password update so concurrent redemptions cannot both succeed.
  const updated = await db
    .updateTable('person')
    .set({
      auth_salt: tokens.salt,
      auth_hash: tokens.hash,
      auth_reset_token: null,
      auth_reset_expires_at: null,
    })
    .where('id', '=', regData[0].id)
    .where('auth_reset_token', '=', tokenHash)
    .where('auth_reset_expires_at', '>', new Date().toISOString())
    .executeTakeFirst();
  if (updated.numUpdatedRows !== 1n) {
    throw new InvalidInputError('Password reset approval code is incorrect.');
  }
  await redisClient.remove(getPersonalInfoCacheKey(regData[0].id));

  return { newTmpPassword: newPassword };
}

export async function changePassword(
  db: Database,
  redisClient: IRedisClient,
  payload: AuthChangePasswordPayload
): Promise<AuthChangePasswordResponse> {
  const regData = await db
    .selectFrom('person')
    .where('email', '=', payload.email)
    .selectAll()
    .execute();

  if (regData.length === 0) {
    throw new NotFoundError('Email is not known to the system');
  }

  await verifyHash(makeClientHash(payload.password, regData[0].auth_salt), regData[0].auth_hash);

  if (calcPasswordStrength(payload.newPassword) < 14) {
    throw new InvalidInputError('Password is too weak');
  }

  const tokens = await makeHashes(payload.newPassword);

  const updated = await db
    .updateTable('person')
    .set({
      auth_salt: tokens.salt,
      auth_hash: tokens.hash,
      auth_reset_token: null,
      auth_reset_expires_at: null,
    })
    .where('id', '=', regData[0].id)
    .where('auth_hash', '=', regData[0].auth_hash)
    .executeTakeFirst();
  if (updated.numUpdatedRows !== 1n) {
    throw new InvalidInputError('Password check failed');
  }
  await redisClient.remove(getPersonalInfoCacheKey(regData[0].id));
  return { authToken: tokens.clientHash };
}

export async function me(
  db: Database,
  redisClient: IRedisClient,
  context: Context
): Promise<AuthMeResponse> {
  if (!context.personId || !context.authToken) {
    throw new ActionNotAllowedError('Should be logged in to use this function');
  }

  const data = await getCachedPersonalData(db, redisClient, context.personId);

  if (data.length === 0) {
    throw new NotFoundError('Person is not known to the system');
  }

  const [personData] = data;

  await verifyHash(context.authToken, personData.auth_hash);

  return {
    personId: context.personId,
    country: personData.country,
    city: personData.city ?? '',
    email: personData.email,
    phone: personData.phone ?? '',
    tenhouId: personData.tenhou_id ?? '',
    title: personData.title,
    hasAvatar: !!personData.has_avatar,
    lastUpdate: personData.last_update ?? '',
    roninId: personData.ronin_id ?? '',
    codeAccount: personData.code_account ?? false,
  };
}

export async function quickAuthorize(
  db: Database,
  redisClient: IRedisClient,
  payload: AuthQuickAuthorizePayload
): Promise<AuthQuickAuthorizeResponse> {
  const personData = await getCachedPersonalData(db, redisClient, payload.personId);
  if (personData.length === 0) {
    throw new NotFoundError('Person is not known to the system');
  }
  await verifyHash(payload.authToken, personData[0].auth_hash);

  if (
    !personData[0].last_login ||
    new Date().getTime() - new Date(personData[0].last_login).getTime() > 1000 * 60 * 60 * 24
  ) {
    await db
      .updateTable('person')
      .set({ last_login: new Date().toISOString() })
      .where('id', '=', personData[0].id)
      .execute();
  }

  return { authSuccess: true };
}

export async function requestRegistration(
  db: Database,
  payload: AuthRequestRegistrationPayload
): Promise<AuthRequestRegistrationResponse> {
  if (!emailRe.test(payload.email)) {
    throw new DataMalformedError('Email address is malformed');
  }

  if (calcPasswordStrength(payload.password) < 14) {
    throw new InvalidInputError('Password is too weak');
  }

  const alreadyRegistered =
    (await db.selectFrom('person').where('email', '=', payload.email).select('id').execute())
      .length > 0;

  if (alreadyRegistered) {
    if (env.development) {
      throw new ExistsError('Already registered');
    } else {
      await sendAlreadyRegisteredMail(payload.email);
      return { approvalCode: '' };
    }
  }

  const tokens = await makeHashes(payload.password);
  const approvalCode = randomBytes(32).toString('hex');
  await db
    .insertInto('registrant')
    .values({
      email: payload.email,
      auth_salt: tokens.salt,
      auth_hash: tokens.hash,
      title: payload.title,
      approval_code: approvalCode,
    })
    .execute();

  if (!env.development) {
    await sendSignupMail(payload.email, '/profile/confirm/' + approvalCode);
    return { approvalCode: '' };
  }

  return { approvalCode };
}

export async function requestResetPassword(
  db: Database,
  redisClient: IRedisClient,
  payload: AuthRequestResetPasswordPayload
): Promise<AuthRequestResetPasswordResponse> {
  const result = await db
    .selectFrom('person')
    .where('email', '=', payload.email)
    .where('id', 'not in', db.selectFrom('tournament_bot').select('person_id'))
    .select('id')
    .execute();

  if (result.length === 0) {
    throw new NotFoundError('Email in not known to auth system');
  }

  const token = randomBytes(32).toString('hex');
  const tokenHash = createHash('sha256').update(token).digest('hex');

  const promises = [];
  promises.push(
    db
      .updateTable('person')
      .set({
        auth_reset_token: tokenHash,
        auth_reset_expires_at: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
      })
      .where('id', '=', result[0].id)
      .execute()
  );
  promises.push(redisClient.remove(getPersonalInfoCacheKey(result[0].id)));

  if (!env.development) {
    promises.push(sendPasswordRecovery(token, payload.email));
    await Promise.all(promises);
    return { resetToken: '' };
  }

  await Promise.all(promises);
  return { resetToken: token };
}
