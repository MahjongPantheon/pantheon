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

import type {
  OnlineSessionPlayer,
  RecordOnlineSessionPayload,
} from '../tsclients/proto/frey.pb.js';
import { isPoolBotId } from '../botPool.js';
import { onlineRanks } from './rating.js';

export function validPoolBot(player: OnlineSessionPlayer) {
  const bot = player.bot;
  return (
    !!bot &&
    isPoolBotId(player.personId) &&
    onlineRanks.includes(bot.rank) &&
    Number.isFinite(bot.rating) &&
    bot.rating >= 0 &&
    Math.round(bot.rating * 1000) / 1000 === bot.rating &&
    bot.rating <= 1_000_000 &&
    Number.isSafeInteger(bot.coins) &&
    bot.coins >= 0
  );
}

/** Preserve historical fingerprints exactly when no transient bot metadata is supplied. */
export function onlineSessionFingerprint(payload: RecordOnlineSessionPayload) {
  return JSON.stringify({
    lobbyId: payload.lobbyId,
    players: payload.players.map(({ personId, startingScore, finalScore, bot }) => ({
      personId,
      startingScore,
      finalScore,
      ...(bot ? { bot } : {}),
    })),
  });
}
