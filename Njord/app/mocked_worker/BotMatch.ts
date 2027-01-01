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

import { LiveMatch, type LiveMatchOptions } from '../worker/LiveMatch/LiveMatch';
import { RustBotWorker } from '../players/RustBotWorker';
import { IRedisClient } from '../util/RedisClient';
import type { BotMatchInfo } from './basic_bot';
import type { PolicySettings } from 'rs-mahjong-bot-node';

export class BotMatch extends LiveMatch {
  constructor(
    client: IRedisClient,
    gameId: string,
    info: BotMatchInfo,
    options: Omit<LiveMatchOptions, 'bots'> & { botPolicy?: PolicySettings } = {}
  ) {
    const { botPolicy, ...matchOptions } = options;
    super(client, gameId, info, {
      ...matchOptions,
      bots: [-1, -2, -3].map((id) => new RustBotWorker(id, botPolicy)),
    });
  }
}
