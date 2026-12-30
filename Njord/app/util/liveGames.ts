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
import { gameData, liveGameInfo, playerInGame, type LiveMatchInfo } from './redisSchema';
import { poolBotLease } from '../players/botPool';

export const gameLaunchLease = (id: string) => `njord:game_launch:${id}`;
export const gameLaunchSeconds = 120;

/** Conditional deletion cannot release a replacement session won by another worker. */
export function releasePlayerGame(client: IRedisClient, player: number, id: string) {
  return client.compareAndSet([{ key: playerInGame(player), before: id, after: null }]);
}

/** A missing game is stale only when no worker still holds its bounded launch lease. */
export async function playerGame(
  client: IRedisClient,
  player: number
): Promise<string | undefined> {
  for (let attempt = 0; attempt < 4; attempt++) {
    const id = await client.get<string | null>(playerInGame(player), null);
    if (!id) return;
    const info = await client.get<LiveMatchInfo | null>(liveGameInfo(id), null);
    const active =
      Array.isArray(info?.players) &&
      info.players.includes(player) &&
      (info.botPlayers === undefined ||
        (Array.isArray(info.botPlayers) && !info.botPlayers.includes(player)));
    if (active || (await client.get(gameLaunchLease(id), null))) {
      if ((await client.get(playerInGame(player), null)) !== id) continue;
      return id;
    }
    if (
      await client.compareAndSet([
        { key: playerInGame(player), before: id, after: null },
        { key: liveGameInfo(id), before: info, after: info },
        { key: gameLaunchLease(id), before: null, after: null },
      ])
    )
      return;
  }
  throw new Error('Player reservation changed');
}

export async function releaseGamePlayers(client: IRedisClient, id: string, info: LiveMatchInfo) {
  const actual = await client.get<LiveMatchInfo | null>(liveGameInfo(id), null);
  if (actual && actual.ownerToken !== info.ownerToken) return false;
  const guard = { key: liveGameInfo(id), before: actual, after: actual };
  await Promise.all([
    ...info.players.map((player) =>
      client.compareAndSet([guard, { key: playerInGame(player), before: id, after: null }])
    ),
    ...(info.poolBots ?? []).map((bot) =>
      client.compareAndSet([guard, { key: poolBotLease(bot.id), before: id, after: null }])
    ),
  ]);
  return true;
}

export async function releaseGame(client: IRedisClient, id: string, info: LiveMatchInfo) {
  if (!(await releaseGamePlayers(client, id, info))) return false;
  for (let attempt = 0; attempt < 4; attempt++) {
    const actual = await client.get<LiveMatchInfo | null>(liveGameInfo(id), null);
    if (actual && actual.ownerToken !== info.ownerToken) return false;
    const data = await client.get(gameData(id), null);
    // A tournament retry deliberately reuses its match ID. Compare the owner
    // generation as well as that ID, and delete state and metadata atomically.
    if (
      await client.compareAndSet([
        { key: liveGameInfo(id), before: actual, after: null },
        { key: gameData(id), before: data, after: null },
      ])
    )
      return true;
  }
  throw new Error('Game cleanup changed concurrently');
}
