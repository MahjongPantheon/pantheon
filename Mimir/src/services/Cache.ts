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

import { IRedisClient, RedisClient, RedisClientMock } from '../helpers/cache/RedisClient.js';
import { ConfigService } from './Config.js';

export class CacheService {
  protected _client: IRedisClient;
  protected _connectPromise?: Promise<any>;

  public constructor(config: ConfigService) {
    if (config.test) {
      this._client = new RedisClientMock();
    } else {
      this._client = new RedisClient(
        config.redis.username,
        config.redis.password,
        config.redis.host,
        config.redis.port
      );
    }
  }

  async connect() {
    this._connectPromise ??= this._client.connect();
    await this._connectPromise;
  }

  async disconnect() {
    await this._client.disconnect();
  }

  get client(): Omit<IRedisClient, 'connect' | 'disconnect'> {
    if (!this._connectPromise) {
      throw new Error('Cache client is not connected yet');
    }
    return this._client;
  }
}
