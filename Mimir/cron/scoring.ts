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

import { Repository } from '../src/services/Repository.js';
import { JobsQueueEntity } from '../src/entities/JobsQueue.entity.js';
import { Model } from '../src/models/Model.js';
import { EventModel } from '../src/models/EventModel.js';
import { settleJobs } from './settleJobs.js';

export async function rebuildScoring(repo: Repository) {
  // Bound each batch to 20 events.
  const jobs = await repo.em.findAll(JobsQueueEntity, {
    where: { jobName: 'scoring' },
    orderBy: { id: 'asc' },
    limit: 20,
  });
  if (jobs.length === 0) {
    return 0;
  }

  const eventModel = Model.getModel(repo, EventModel);
  const unique = new Map<number, (typeof jobs)[number]>();
  for (const job of jobs) {
    unique.set(+JSON.parse(job.jobArguments).eventId, job);
  }
  await settleJobs(
    Array.from(unique.values(), (job) => async () => {
      const { eventId } = JSON.parse(job.jobArguments);
      try {
        await eventModel.rebuildEventScoring(+eventId);
      } catch (error) {
        throw new Error(
          `Scoring rebuild failed for event ${eventId} (job ${job.id}): ${String(error)}`,
          {
            cause: error,
          }
        );
      }
    }),
    repo.config.cronConcurrency
  );
  repo.em.remove(jobs);
  return jobs.length;
}
