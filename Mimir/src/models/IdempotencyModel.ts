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

import { authenticateCaller } from '../helpers/authentication.js';
import { createHash } from 'node:crypto';
import { TwirpError } from 'twirpscript';
import { TransactionPropagation } from '@mikro-orm/core';
import { RpcOperationEntity } from '../entities/RpcOperation.entity.js';
import { Model } from './Model.js';

function canonical(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value)
        .filter(([, item]) => item !== undefined)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([key, item]) => [key, canonical(item)])
    );
  }
  return value;
}

function digest(value: unknown): string {
  return createHash('sha256')
    .update(JSON.stringify(canonical(value)))
    .digest('hex');
}

export class IdempotencyModel extends Model {
  // Validate credentials before looking up a caller's saved response.
  async authenticate() {
    if (!(await authenticateCaller(this.repo))) {
      throw new TwirpError({ code: 'unauthenticated', msg: 'Authentication required' });
    }
  }

  async execute<T extends object>(
    scope: string,
    method: string,
    key: string | null | undefined,
    request: unknown,
    action: () => Promise<T>,
    legacyRequests: unknown[] = []
  ): Promise<T> {
    if (!key || key.length > 200)
      throw new TwirpError({
        code: 'invalid_argument',
        msg: 'A valid idempotency key is required',
      });
    const id = digest([scope, method, key]);
    const requestHash = digest(request);
    return this.repo.em.transactional(
      async () => {
        // Serialize identical operations across processes. A rollback releases the claim;
        // a commit publishes the business writes and saved response together.
        await this.repo.em.execute('select pg_advisory_xact_lock(hashtextextended(?, 0))', [id]);
        const saved = await this.repo.em.findOne(RpcOperationEntity, { id });
        if (saved) {
          if (
            saved.requestHash !== requestHash &&
            !legacyRequests.some((legacy) => digest(legacy) === saved.requestHash)
          ) {
            throw new TwirpError({
              code: 'already_exists',
              msg: 'Idempotency key was already used with different parameters',
            });
          }
          return saved.response as T;
        }
        const response = await action();
        this.repo.em.persist(
          this.repo.em.create(RpcOperationEntity, {
            id,
            requestHash,
            response,
            createdAt: new Date(),
          })
        );
        return response;
      },
      { propagation: TransactionPropagation.REQUIRED }
    );
  }
}
