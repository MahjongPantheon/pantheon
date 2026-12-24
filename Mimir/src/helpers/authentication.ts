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

import type { Repository } from '../services/Repository.js';

export async function authenticateCaller(repo: Repository): Promise<boolean> {
  if (repo.meta.isInternalQuery) return true;
  const { personId, authToken } = repo.meta;
  if (!personId || !authToken) return false;
  try {
    return (await repo.frey.QuickAuthorize({ personId, authToken })).authSuccess;
  } catch (error) {
    if (
      error &&
      typeof error === 'object' &&
      'code' in error &&
      typeof error.code === 'string' &&
      ['invalid_argument', 'not_found', 'unauthenticated', 'permission_denied'].includes(error.code)
    )
      return false;
    throw error;
  }
}
