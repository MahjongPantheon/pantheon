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

export const jobNames = [
  'tournamentPrizes',
  'achievements',
  'playerStats',
  'metrics',
  'scoring',
] as const;
export type JobName = (typeof jobNames)[number];

export function isJobName(value: string | undefined): value is JobName {
  return jobNames.some((name) => name === value);
}

export const jobLockNamespace = 1346457172;
const jobLockKeys: Record<JobName, number> = {
  tournamentPrizes: 5,
  achievements: 1,
  playerStats: 2,
  metrics: 3,
  scoring: 4,
};

export function jobLockKey(name: JobName) {
  return jobLockKeys[name];
}
