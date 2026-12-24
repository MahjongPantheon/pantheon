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

export async function settleJobs<Results extends unknown[]>(
  jobs: { [Index in keyof Results]: () => Promise<Results[Index]> },
  concurrency = Math.max(jobs.length, 1)
): Promise<Results> {
  if (!Number.isSafeInteger(concurrency) || concurrency < 1) {
    throw new Error('Job concurrency must be a positive integer');
  }
  const results: PromiseSettledResult<unknown>[] = new Array(jobs.length);
  let next = 0;
  async function worker() {
    while (next < jobs.length) {
      const index = next++;
      try {
        results[index] = { status: 'fulfilled', value: await jobs[index]() };
      } catch (reason) {
        results[index] = { status: 'rejected', reason };
      }
    }
  }
  // Settle all operations before the caller can roll back its transaction.
  await Promise.all(Array.from({ length: Math.min(concurrency, jobs.length) }, worker));
  const failure = results.find((result) => result.status === 'rejected');
  if (failure?.status === 'rejected') {
    throw failure.reason;
  }
  return results.map((result) => (result as PromiseFulfilledResult<unknown>).value) as Results;
}
