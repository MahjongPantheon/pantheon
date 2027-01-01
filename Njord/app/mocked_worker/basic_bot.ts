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

import { v4 } from 'uuid';
import { friendlyPlayer } from '../friendly/FriendlyRooms';
import { IRedisClient } from '../util/RedisClient';
import { aiGameInfo, lobbyEventsEgress, playerInGame } from '../util/redisSchema';
import { BotMatch } from './BotMatch';
import type { LiveMatchOptions } from '../worker/LiveMatch/LiveMatch';
import { startingSeats } from '../util/startingSeats';
import type { PolicySettings } from 'rs-mahjong-bot-node';

import {
  gameLaunchLease,
  gameLaunchSeconds,
  playerGame,
  releasePlayerGame,
} from '../util/liveGames';

export type BotMatchInfo = {
  ownerToken?: string;
  human: number;
  lobbyId: number;
  players: number[];
  characterChallenge?: CharacterChallengeMatch;
};
export type BotMatchOptions = Omit<LiveMatchOptions, 'bots'> & {
  loadBotPolicy?: () => Promise<PolicySettings>;
  challenge?: { id: string; claim(gameId: string): Promise<CharacterChallengeMatch> };
};

/** Only the consumer winning the reservation creates the three participants. */
export async function createBotMatch(
  client: IRedisClient,
  human: number,
  lobbyId: number,
  options: BotMatchOptions = {}
) {
  const gameId = v4();
  await playerGame(client, human);
  if (await client.get(friendlyPlayer(human), null))
    throw new Error('Player is in a friendly room');
  if (
    !(await client.compareAndSet([
      { key: playerInGame(human), before: null, after: gameId },
      { key: gameLaunchLease(gameId), before: null, after: gameId, ttl: gameLaunchSeconds },
      { key: friendlyPlayer(human), before: null, after: null },
    ]))
  ) {
    const existingId = await client.get<string>(playerInGame(human));
    const existing = await client.get<BotMatchInfo | null>(aiGameInfo(existingId), null);
    if (!existing && (await client.get(gameLaunchLease(existingId), null))) return;
    if (!existing) throw new Error('Finish the current session first');
    if (existing.human !== human) throw new Error('Finish the current session first');
    if (options.challenge && existing.characterChallenge?.id !== options.challenge.id)
      throw new Error('Finish the current session first');
    await client.publish(lobbyEventsEgress(), {
      type: 'egress_lobbyMatchReady',
      lobbyId: existing.lobbyId,
      gameId: existingId,
      players: existing.players,
      withAi: true,
      ...(existing.characterChallenge ? { characterChallenge: existing.characterChallenge } : {}),
    });
    return;
  }
  let match: BotMatch | undefined;
  try {
    const { loadBotPolicy, ...matchOptions } = options;
    const botPolicy = await loadBotPolicy?.();
    const characterChallenge = await options.challenge?.claim(gameId);
    const info: BotMatchInfo = {
      ownerToken: v4(),
      human,
      lobbyId,
      players: startingSeats([human, -1, -2, -3]),
      ...(characterChallenge ? { characterChallenge } : {}),
    };
    match = new BotMatch(client, gameId, info, { ...matchOptions, botPolicy });
    await client.set(aiGameInfo(gameId), info);
    await match.connect();
    await client.publish(lobbyEventsEgress(), {
      type: 'egress_lobbyMatchReady',
      lobbyId,
      gameId,
      players: info.players,
      withAi: true,
      ...(characterChallenge ? { characterChallenge } : {}),
    });
  } catch (error) {
    if (match) await match.close();
    else await releasePlayerGame(client, human, gameId);
    throw error;
  } finally {
    await client.compareAndSet([{ key: gameLaunchLease(gameId), before: gameId, after: null }]);
  }
}
