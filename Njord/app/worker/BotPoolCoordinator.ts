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
import type { OnlineRank } from 'tsclients/proto/frey.pb';
import type { IRedisClient } from '../util/RedisClient';
import { friendlyPlayer } from '../friendly/FriendlyRooms';
import {
  lobbyEventsEgress,
  liveGameInfo,
  matchmakingData,
  matchmakingLock,
  playerInGame,
  playerInLobby,
} from '../util/redisSchema';
import {
  poolBotLease,
  poolLeaseSeconds,
  poolWaitDeadlines,
  poolWaitTiers,
  poolWaitMs,
  poolBotForMatch,
  botPoolForRank,
  type BotPoolTier,
  type BotPoolConfig,
  type PoolBot,
} from '../players/botPool';

import {
  gameLaunchLease,
  gameLaunchSeconds,
  playerGame,
  releasePlayerGame,
} from '../util/liveGames';

/** Bots never enter the human queue. Select vacancies while holding the same lobby lock. */
export class BotPoolCoordinator {
  constructor(
    private readonly redis: IRedisClient,
    private readonly config: BotPoolConfig,
    private readonly startMatch: (id: string, players: number[], bots: PoolBot[]) => Promise<void>,
    private readonly random = Math.random,
    private readonly loadRank: (id: number) => Promise<OnlineRank> = async () => 'NOVICE'
  ) {}

  async queued(id: number) {
    await this.redis.hSetNX(poolWaitDeadlines, String(id), Date.now() + poolWaitMs(this.random));
    await this.loadTier(id);
  }
  private async loadTier(id: number) {
    if (await this.redis.hExists(poolWaitTiers, String(id))) return;
    const rank = id > 0 ? await this.loadRank(id) : 'NOVICE';
    await this.redis.hSetNX(poolWaitTiers, String(id), botPoolForRank(rank));
  }
  async removed(id: number) {
    await this.redis.hDel(poolWaitDeadlines, String(id));
    await this.redis.hDel(poolWaitTiers, String(id));
  }

  async tick() {
    if (!this.config.enabled || !this.config.bots.length) return;
    // Load missing ranks before acquiring the queue lock, including pre-upgrade requests.
    const waiting = await this.redis.get<number[]>(matchmakingData(0), []);
    if (waiting.length >= 4) return;
    for (const id of waiting) await this.loadTier(id);
    const lock = matchmakingLock(0);
    const count = await this.redis.incr(lock);
    if (count !== 1) {
      await this.redis.decr(lock);
      return;
    }
    let claim: { id: string; humans: number[]; bots: PoolBot[] } | undefined;
    try {
      const queue = await this.redis.get<number[]>(matchmakingData(0), []);
      // Four waiting people are always handled by normal matchmaking, never replaced by bots.
      if (!queue.length || queue.length >= 4) return;
      const humans: number[] = [];
      for (const id of queue) {
        const lobby = await this.redis.hGet<number | undefined>(playerInLobby(), String(id));
        if (
          lobby === 0 &&
          !(await playerGame(this.redis, id)) &&
          !(await this.redis.get(friendlyPlayer(id), null))
        )
          humans.push(id);
        else await this.removed(id);
      }
      if (humans.length !== queue.length) await this.redis.set(matchmakingData(0), humans);
      if (!humans.length) return;
      const deadlines = await this.redis.hGetAll<number>(poolWaitDeadlines);
      for (const id of humans)
        if (deadlines[id] === undefined)
          await this.redis.hSetNX(
            poolWaitDeadlines,
            String(id),
            Date.now() + poolWaitMs(this.random)
          );
      const tiers = await this.redis.hGetAll<BotPoolTier>(poolWaitTiers);
      if (humans.some((id) => !tiers[id])) return;
      if (!humans.some((id) => deadlines[id] !== undefined && deadlines[id] <= Date.now())) return;
      // Requests record intent before taking the queue lock. Let those humans finish
      // joining rather than claim their seats while they are waiting for this lock.
      for (const id of Object.keys(deadlines).map(Number)) {
        if (humans.includes(id)) continue;
        if (
          (await this.redis.hGet<number | undefined>(playerInLobby(), String(id))) === 0 &&
          !(await this.redis.get(friendlyPlayer(id), null)) &&
          !(await playerGame(this.redis, id))
        )
          return;
      }
      const tier = humans.some((id) => tiers[id] === 'beginner') ? 'beginner' : 'regular';
      const available: PoolBot[] = [];
      for (const bot of this.config.bots) {
        if (bot.pool !== tier) continue;
        const key = poolBotLease(bot.id);
        const lease = await this.redis.get<string | null>(key, null);
        if (!lease) {
          available.push(bot);
          continue;
        }
        // A failed launch can lose its cleanup write during a Redis outage.
        // Recover only after both its metadata and bounded launch lease are gone.
        if (
          (await this.redis.get(liveGameInfo(lease), null)) ||
          (await this.redis.get(gameLaunchLease(lease), null))
        )
          continue;
        if (
          await this.redis.compareAndSet([
            { key, before: lease, after: null },
            { key: liveGameInfo(lease), before: null, after: null },
            { key: gameLaunchLease(lease), before: null, after: null },
          ])
        )
          available.push(bot);
      }
      if (available.length < 4 - humans.length) return;
      for (let i = available.length - 1; i > 0; i--) {
        const index = Math.floor(this.random() * (i + 1));
        [available[i], available[index]] = [available[index], available[i]];
      }
      const bots = available
        .slice(0, 4 - humans.length)
        .map((bot) => poolBotForMatch(bot, this.random));
      const id = v4();
      const acquired: PoolBot[] = [];
      try {
        for (const bot of bots) {
          if (!(await this.redis.setNX(poolBotLease(bot.id), id))) {
            for (const owned of acquired)
              await this.redis.compareAndSet([
                { key: poolBotLease(owned.id), before: id, after: null },
              ]);
            return;
          }
          acquired.push(bot);
          await this.redis.expire(poolBotLease(bot.id), poolLeaseSeconds);
          // Older owners reserved pool profiles as if they were real players.
          // The exclusive profile lease replaces that obsolete global index.
          const legacy = await this.redis.get<string | null>(playerInGame(bot.id), null);
          if (legacy) await releasePlayerGame(this.redis, bot.id, legacy);
        }
        const reservations = [
          { key: gameLaunchLease(id), before: null, after: id, ttl: gameLaunchSeconds },
          ...humans.flatMap((human) => [
            { key: playerInGame(human), before: null, after: id },
            { key: friendlyPlayer(human), before: null, after: null },
          ]),
        ];
        if (!(await this.redis.compareAndSet(reservations))) {
          for (const owned of acquired)
            await this.redis.compareAndSet([
              { key: poolBotLease(owned.id), before: id, after: null },
            ]);
          return;
        }
        claim = { id, humans, bots };
        await this.redis.set(matchmakingData(0), []);
      } catch (error) {
        for (const owned of acquired)
          await this.redis.compareAndSet([
            { key: poolBotLease(owned.id), before: id, after: null },
          ]);
        for (const human of humans) await releasePlayerGame(this.redis, human, id);
        throw error;
      }
    } finally {
      await this.redis.decr(lock);
    }
    if (!claim) return;
    // Profile loading and game creation happen after committing the seat claim and releasing the lock.
    try {
      await this.startMatch(
        claim.id,
        [...claim.humans, ...claim.bots.map((bot) => bot.id)],
        claim.bots
      );
    } catch (error) {
      for (const bot of claim.bots)
        await this.redis.compareAndSet([
          { key: poolBotLease(bot.id), before: claim.id, after: null },
        ]);
      for (const human of claim.humans) {
        await releasePlayerGame(this.redis, human, claim.id);
        await this.redis.publish(lobbyEventsEgress(), {
          type: 'egress_matchmakingFailed',
          playerId: human,
        });
      }
      throw error;
    } finally {
      await this.redis.compareAndSet([
        { key: gameLaunchLease(claim.id), before: claim.id, after: null },
      ]);
      for (const human of claim.humans) await this.removed(human);
    }
  }

  start() {
    const timer = setInterval(
      () => void this.tick().catch((error) => console.error('Bot pool matchmaking failed', error)),
      500
    );
    timer.unref?.();
    return async () => {
      clearInterval(timer);
    };
  }
}
