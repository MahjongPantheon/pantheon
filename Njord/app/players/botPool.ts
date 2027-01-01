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

import { readFileSync } from 'node:fs';
import type { PolicySettings } from 'rs-mahjong-bot-node';
import type { OnlineRank } from 'tsclients/proto/frey.pb';
import { isPoolBotId, type PoolBotProfile } from '../../../Common/botPool';
import { guestCharacter, guestName } from '../../../Common/guests';
import { onlineRanks, rankEntryRating } from '../../../Common/gaming/rating';
import defaults from '../../config/bot-pool.json';

export type BotDelay = { min: number; max: number };
export type BotPoolTier = 'beginner' | 'regular';
export type PoolBot = PoolBotProfile & {
  pool: BotPoolTier;
  policy: PolicySettings;
  responseDelayMs: BotDelay;
};
export type BotPoolConfig = { enabled: boolean; bots: PoolBot[] };
export const poolBotLease = (id: number) => `njord:pool_bot:${id}`;
export const poolWaitDeadlines = 'njord:pool_wait_deadlines';
export const poolWaitTiers = 'njord:pool_wait_tiers';
export const poolLeaseSeconds = 6 * 3600;
export const poolWaitMs = (random = Math.random) => 30000 + Math.floor(random() * 31) * 1000;
export const botPoolForRank = (rank: OnlineRank = 'NOVICE'): BotPoolTier =>
  rank === 'NOVICE' || rank === 'ROOKIE' ? 'beginner' : 'regular';

const otherCharacters = [
  ...Array.from({ length: 12 }, (_, i) => `female${i + 3}`),
  ...Array.from({ length: 4 }, (_, i) => `male${i + 1}`),
];

/** Choose once per session; the claimed profile then travels with snapshots and replays. */
export function poolBotForMatch(bot: PoolBot, random = Math.random): PoolBot {
  const profile: PoolBot = { ...bot, rank: 'NOVICE', rating: 0 };
  if (random() < 0.7) return { ...profile, name: guestName, characterId: guestCharacter };
  const choice = random();
  const characterId =
    choice < 0.4
      ? 'female1'
      : choice < 0.9
        ? 'female2'
        : otherCharacters[Math.floor(random() * otherCharacters.length)];
  return { ...profile, characterId };
}

export function parseBotPool(value: unknown): BotPoolConfig {
  const fail = (message: string): never => {
    throw new Error('Invalid bot pool: ' + message);
  };
  if (!value || typeof value !== 'object') return fail('provide an object');
  const data = value as { enabled?: unknown; bots?: unknown };
  if (typeof data.enabled !== 'boolean' || !Array.isArray(data.bots))
    return fail('enabled and bots are required');
  if (data.bots.length > 512) return fail('at most 512 profiles');
  const ids = new Set<number>();
  const bots = data.bots.map((item: unknown): PoolBot => {
    if (!item || typeof item !== 'object') return fail('profile must be an object');
    const bot = item as Partial<PoolBot>;
    if (!isPoolBotId(bot.id ?? 0) || ids.has(bot.id!))
      return fail('IDs must be unique pool bot IDs (-1000 through -999999)');
    ids.add(bot.id!);
    if (typeof bot.name !== 'string' || !bot.name.trim() || bot.name.length > 80)
      return fail('name must contain 1..80 characters');
    if (
      typeof bot.characterId !== 'string' ||
      !/^(?:charbot|(?:male[1-4]|female(?:[1-9]|1[0-4]))(?:_bond)?)$/.test(bot.characterId)
    )
      return fail('unknown characterId');
    if (!onlineRanks.includes(bot.rank!)) return fail('unknown rank');
    const rating = bot.rating ?? rankEntryRating(bot.rank!);
    if (
      !Number.isFinite(rating) ||
      rating < 0 ||
      rating > 1_000_000 ||
      Math.round(rating * 1000) / 1000 !== rating
    )
      return fail('rating must have at most three decimal places');
    const coins = bot.coins ?? 1000;
    if (!Number.isSafeInteger(coins) || coins < 0 || coins > 1_000_000)
      return fail('coins must be 0..1000000');
    const pool = bot.pool ?? 'beginner';
    if (pool !== 'beginner' && pool !== 'regular') return fail('unknown pool');
    const policy = bot.policy ?? {};
    const allowed = [
      'defenceEnabled',
      'tenpaiDangerAdjustment',
      'oneShantenDangerAdjustment',
      'twoShantenDangerAdjustment',
      'lookahead',
    ];
    if (typeof policy !== 'object' || Object.keys(policy).some((key) => !allowed.includes(key)))
      return fail('unknown policy setting');
    if (policy.defenceEnabled !== undefined && typeof policy.defenceEnabled !== 'boolean')
      return fail('defenceEnabled must be boolean');
    for (const key of [
      'tenpaiDangerAdjustment',
      'oneShantenDangerAdjustment',
      'twoShantenDangerAdjustment',
    ] as const)
      if (
        policy[key] !== undefined &&
        (!Number.isInteger(policy[key]) || Math.abs(policy[key]) > 12)
      )
        return fail(key + ' must be -12..12');
    if (policy.lookahead !== undefined && policy.lookahead !== 1 && policy.lookahead !== 2)
      return fail('lookahead must be 1 or 2');
    const delay = bot.responseDelayMs ?? { min: 500, max: 2000 };
    if (
      !Number.isInteger(delay.min) ||
      !Number.isInteger(delay.max) ||
      delay.min < 0 ||
      delay.max < delay.min ||
      delay.max > 5000
    )
      return fail('response delay must be ordered within 0..5000 milliseconds');
    return {
      id: bot.id!,
      name: bot.name.trim(),
      characterId: bot.characterId,
      rank: bot.rank!,
      rating,
      coins,
      pool,
      policy: { lookahead: pool === 'beginner' ? 1 : 2, ...policy },
      responseDelayMs: { ...delay },
    };
  });
  if (data.enabled && !bots.length) return fail('enabled pool must contain profiles');
  return { enabled: data.enabled, bots };
}

export function loadBotPool(env: Record<string, string | undefined>) {
  return parseBotPool(
    env.NJORD_BOT_POOL_FILE ? JSON.parse(readFileSync(env.NJORD_BOT_POOL_FILE, 'utf8')) : defaults
  );
}
