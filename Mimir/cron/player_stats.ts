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
import { JobsQueueEntity } from '../src/entities/JobsQueue.entity';
import { Model } from '../src/models/Model';
import { PlayerStatsModel } from '../src/models/PlayerStatsModel';
import { settleJobs } from './settleJobs.js';

export async function rebuildPlayerStats(repo: Repository) {
  const jobs = await repo.em.findAll(JobsQueueEntity, {
    where: {
      jobName: 'playerStats',
    },
    orderBy: { id: 'asc' },
    limit: 300,
  });

  if (jobs.length === 0) {
    return 0;
  }

  const playerModel = Model.getModel(repo, PlayerStatsModel);
  const unique = new Map<string, { playerId: number; eventId: number }>();
  for (const job of jobs) {
    const { playerId, eventId } = JSON.parse(job.jobArguments);
    unique.set(`${+eventId}:${+playerId}`, { playerId: +playerId, eventId: +eventId });
  }
  await settleJobs(
    Array.from(unique.values(), ({ playerId, eventId }) => async () => {
      await playerModel.getPlayerStats(
        { playerId: +playerId, eventIdList: [+eventId] },
        { forceRebuild: true }
      );
    }),
    repo.config.cronConcurrency
  );

  repo.em.remove(jobs);
  return jobs.length;
}
