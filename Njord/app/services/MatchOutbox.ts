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

import type { IRedisClient } from '../util/RedisClient';

/** Persist each match before dispatch, and retry unacknowledged matches after a restart. */
export class MatchOutbox<T> {
  private readonly inFlight = new Map<string, Promise<void>>();

  constructor(
    private readonly redis: IRedisClient,
    private readonly key: string,
    private readonly send: (id: string, value: T) => Promise<unknown>
  ) {}

  async enqueue(id: string, value: T) {
    await this.redis.hSet(this.key, id, value);
    // A concurrent retry scan may already have read its snapshot. Start this
    // match immediately without waiting for other matches or the next scan.
    void this.deliver(id, value);
  }

  async flush() {
    const pending = await this.redis.hGetAll<T>(this.key);
    for (const [id, value] of Object.entries(pending)) await this.deliver(id, value);
  }

  private deliver(id: string, value: T) {
    const active = this.inFlight.get(id);
    if (active) return active;
    const delivery = this.attempt(id, value).finally(() => this.inFlight.delete(id));
    this.inFlight.set(id, delivery);
    return delivery;
  }

  private async attempt(id: string, value: T) {
    try {
      await this.send(id, value);
      await this.redis.hDel(this.key, id);
    } catch (error) {
      console.error('Match delivery will be retried', this.key, id, error);
    }
  }
}
