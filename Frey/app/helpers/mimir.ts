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

import { ClearStatCache } from 'tsclients/proto/mimir.pb';
import { env } from './env';

export async function clearStatCache(personId: number) {
  if (process.env.NODE_ENV !== 'test') {
    await ClearStatCache({ playerId: personId }, { baseURL: env.mimirUrl, prefix: '/v2' });
  }
}
