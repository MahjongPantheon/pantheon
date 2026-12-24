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

import type { TestProject } from 'vitest/node';
import setup from './setup';
import teardown from './teardown';

export default async function globalSetup(project: TestProject) {
  const coverage = project.vitest.config.coverage;
  const config = {
    collectCoverage: Boolean(coverage.enabled),
    coverageDirectory: coverage.reportsDirectory,
  };
  await setup(config);
  return () => teardown(config);
}
