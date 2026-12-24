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

import { createDb } from './db.js';
import { aggregateDaily, aggregateMonthly, cleanupErrors } from './aggregation.js';
import { createMetrics } from './metrics.js';

const db = createDb();
try {
  switch (process.argv[2]) {
    case 'aggregate_daily':
      await aggregateDaily(db);
      break;
    case 'aggregate_monthly':
      await aggregateMonthly(db);
      break;
    case 'cleanup_errors':
      await cleanupErrors(db);
      break;
    case 'send_stats': {
      const count = await db
        .selectFrom('sys_errors')
        .select((eb) => eb.fn.countAll<string>().as('count'))
        .executeTakeFirstOrThrow();
      const metrics = await createMetrics();
      try {
        await metrics.update([{ m: 'sys_errors', v: Number(count.count), s: 'hugin' }]);
      } finally {
        await metrics.close();
      }
      break;
    }
    default:
      throw new Error('Unknown Hugin maintenance job');
  }
} finally {
  await db.destroy();
}
