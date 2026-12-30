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

import type { Context } from '../context';
import { verifyHash } from './auth';
import { ActionNotAllowedError } from './errors';

export async function requireSuperadmin(context: Context) {
  if (!context.personId || !context.authToken)
    throw new ActionNotAllowedError('Superadmin credentials required');
  const person = await context.db
    .selectFrom('person')
    .select(['auth_hash', 'is_superadmin', 'disabled'])
    .where('id', '=', context.personId)
    .executeTakeFirst();
  if (!person || person.is_superadmin !== 1 || person.disabled)
    throw new ActionNotAllowedError('Superadmin credentials required');
  await verifyHash(context.authToken, person.auth_hash);
  return context.personId;
}
