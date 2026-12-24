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

import type { IRedisClient } from './RedisClient';
import { lobbyMutedPlayers } from './redisSchema';

/** Redis failures propagate: unavailable moderation storage must never allow a muted send. */
export async function isLobbyChatMuted(redis: IRedisClient, lobby: number, personId: number) {
  return lobby > 0 && (await redis.hExists(lobbyMutedPlayers(lobby), String(personId)));
}
