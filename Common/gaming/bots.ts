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
