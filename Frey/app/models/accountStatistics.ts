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

import { sql } from 'kysely';
import type { AccountStatisticsResponse } from 'tsclients/proto/frey.pb';
import type { Context } from '../context';
import { requireSuperadmin } from '../helpers/superadmin';

export async function getAccountStatistics(context: Context): Promise<AccountStatisticsResponse> {
  await requireSuperadmin(context);
  const generatedAt = new Date().toISOString();
  const activeSince = new Date(Date.parse(generatedAt) - 30 * 24 * 60 * 60 * 1000).toISOString();
  const counts = await context.db
    .selectFrom('person')
    .where((eb) =>
      eb.not(
        eb.exists(
          eb
            .selectFrom('tournament_bot')
            .select('person_id')
            .whereRef('tournament_bot.person_id', '=', 'person.id')
        )
      )
    )
    .select((eb) => [
      eb.fn.countAll().as('total'),
      sql<number>`count(*) filter (where person.disabled = 0
        and person.last_login >= ${activeSince}::timestamp
        and person.last_login < ${generatedAt}::timestamp)`.as('active'),
    ])
    .executeTakeFirstOrThrow();
  return {
    totalAccounts: Number(counts.total),
    activeAccounts: Number(counts.active),
    activeSince,
    generatedAt,
  };
}
