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

import { JobsQueueEntity } from '../entities/JobsQueue.entity.js';
import { Model } from './Model.js';

export class CronModel extends Model {
  public async getPendingJobs(limit: number) {
    return this.repo.em.findAll(JobsQueueEntity, {
      orderBy: { createdAt: 'asc' },
      limit,
    });
  }

  public async scheduleRecalcStats(eventId: number, playerIds: number[]) {
    playerIds.forEach((id) => {
      const job = new JobsQueueEntity();
      job.createdAt = new Date().toISOString();
      job.jobName = 'playerStats';
      job.jobArguments = JSON.stringify({ eventId, playerId: id });
      this.repo.em.persist(job);
    });
  }

  public async scheduleRecalcAchievements(eventId: number) {
    const job = new JobsQueueEntity();
    job.createdAt = new Date().toISOString();
    job.jobName = 'achievements';
    job.jobArguments = JSON.stringify({ eventId });
    this.repo.em.persist(job);
  }
}
