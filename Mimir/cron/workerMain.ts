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

import { isJobName } from './jobs.js';
import { runWorker } from './runner.js';
import type { Options } from '@mikro-orm/postgresql';

export async function workerMain(config: Options) {
  const name = process.argv[2];
  try {
    if (!isJobName(name)) {
      throw new Error(`Unknown cron job: ${name}`);
    }
    await runWorker(name, config);
    process.exit(0);
  } catch (error) {
    console.error(JSON.stringify({ job: name, status: 'failed', error: String(error) }));
    process.exit(1);
  }
}
