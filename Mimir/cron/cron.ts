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

import cron from 'node-cron';
import { jobNames } from './jobs.js';
import { JobScheduler } from './scheduler.js';

const scheduler = new JobScheduler();
const task = cron.schedule('* * * * *', () => scheduler.runCycle(jobNames), {
  name: 'mimir-jobs',
  noOverlap: true,
});

let stopping = false;
async function shutdown() {
  if (stopping) return;
  stopping = true;
  task.stop();
  await scheduler.stop();
  process.exit(0);
}

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
