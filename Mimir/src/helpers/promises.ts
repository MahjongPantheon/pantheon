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

type ValuesOf<T extends Record<string, () => Promise<any>>> = {
  [K in keyof T]: T[K] extends () => Promise<infer U> ? U : never;
};

type ErrorsOf<T extends Record<string, () => Promise<any>>> = {
  [K in keyof T]: unknown;
};

interface RunWithLimitResult<T extends Record<string, () => Promise<any>>> {
  values: Partial<ValuesOf<T>>;
  errors: Partial<ErrorsOf<T>>;
}

/**
 * Runs a map of named promise-returning functions with a concurrency limit.
 * At most `limit` getters run at the same time. After a getter finishes,
 * that worker waits `timeout` ms before picking up the next getter.
 */
export async function runWithLimit<T extends Record<string, () => Promise<any>>>(
  getters: T,
  limit: number,
  timeout = 0
): Promise<RunWithLimitResult<T>> {
  if (!Number.isFinite(limit) || limit <= 0) {
    throw new Error('limit must be a positive number');
  }

  const keys = Object.keys(getters) as Array<keyof T>;

  const values: Partial<ValuesOf<T>> = {};
  const errors: Partial<ErrorsOf<T>> = {};

  let nextIndex = 0;

  const delay = (ms: number) =>
    new Promise<void>((resolve) => {
      setTimeout(resolve, ms);
    });

  async function worker(): Promise<void> {
    while (true) {
      const currentIndex = nextIndex++;
      if (currentIndex >= keys.length) {
        return; // nothing left to pick up
      }

      const key = keys[currentIndex];
      const getter = getters[key]; // typed as T[typeof key], not `unknown`

      try {
        const value = await getter();
        values[key] = value as ValuesOf<T>[typeof key];
      } catch (error) {
        errors[key] = error;
      }

      if (timeout > 0 && nextIndex < keys.length) {
        await delay(timeout);
      }
    }
  }

  const workerCount = Math.min(limit, keys.length);
  const workers = Array.from({ length: workerCount }, () => worker());

  await Promise.all(workers);

  return { values, errors };
}
