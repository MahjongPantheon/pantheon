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

import { Entity, Index, PrimaryKey, Property } from '@mikro-orm/decorators/legacy';

@Entity({ tableName: 'jobs_queue' })
@Index({ properties: ['createdAt'] })
export class JobsQueueEntity {
  @PrimaryKey()
  id!: number;

  @Property({ fieldName: 'job_arguments' })
  jobArguments!: string;

  @Property({ fieldName: 'job_name', type: 'varchar' })
  jobName!: JobName;

  @Property({
    fieldName: 'created_at',
    type: 'string',
    columnType: 'timestamp',
  })
  createdAt!: string;
}

export type JobName = 'achievements' | 'playerStats' | 'scoring';
