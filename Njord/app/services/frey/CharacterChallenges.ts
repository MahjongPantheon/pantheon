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

import {
  StartOnlineCharacterChallenge,
  FinishOnlineCharacterChallenge,
  type FinishOnlineCharacterChallengePayload,
} from 'tsclients/proto/frey.pb';
import type { ClientConfiguration } from 'twirpscript';
import type { IRedisClient } from '../../util/RedisClient';
import {
  playerInGame,
  liveGameInfo,
  liveGameEgress,
  gameData,
  type LiveMatchUpdate,
} from '../../util/redisSchema';

const pendingResults = 'njord:completed_character_challenges';
const activeChallenges = 'njord:active_character_challenges';
export type ChallengeLease = FinishOnlineCharacterChallengePayload & { expiresAt: number };

/** Durable, idempotent delivery of challenge rewards, separate from ranked settlement. */
export class CharacterChallenges {
  private readonly configuration: ClientConfiguration;
  private running?: Promise<void>;
  constructor(
    env: Record<string, string | undefined>,
    private readonly redis: IRedisClient
  ) {
    this.configuration = {
      prefix: '/v2',
      baseURL: env.FREY_URL_INTERNAL ?? env.FREY_URL ?? 'http://frey.pantheon.internal',
      rpcTransport: (url, options) =>
        fetch(url, {
          ...options,
          headers: {
            ...options.headers,
            'X-Internal-Query-Secret': env.INTERNAL_QUERY_SECRET ?? '',
          },
          signal: AbortSignal.timeout(10000),
        }),
    };
  }
  async claim(
    personId: number,
    challengeId: string,
    matchId: string
  ): Promise<CharacterChallengeMatch> {
    // Keep an expiry even if Frey commits the claim but its response is lost.
    await this.heartbeat({
      personId,
      challengeId,
      matchId,
      playerScore: 25000,
      targetScore: 25000,
      forfeited: true,
      expiresAt: Date.now() + 10 * 60_000,
    });
    let challenge;
    try {
      challenge = await StartOnlineCharacterChallenge(
        { personId, challengeId, matchId },
        this.configuration
      );
    } catch (error) {
      if (this.permanent(error)) await this.redis.hDel(activeChallenges, matchId);
      throw error;
    }
    return {
      id: challenge.id,
      characterId: challenge.characterId,
      targetPlayer: -1,
    };
  }
  async finish(payload: FinishOnlineCharacterChallengePayload) {
    await this.redis.hSet(pendingResults, payload.matchId, payload);
    const result = await FinishOnlineCharacterChallenge(payload, this.configuration);
    await this.redis.hDel(pendingResults, payload.matchId);
    await this.redis.hDel(activeChallenges, payload.matchId);
    return {
      id: result.id,
      characterId: result.characterId,
      won: result.status === 'WON',
      awardedGems: result.awardedGems,
    };
  }
  heartbeat(lease: ChallengeLease) {
    return this.redis.hSet(activeChallenges, lease.matchId, lease);
  }
  private async release(payload: FinishOnlineCharacterChallengePayload) {
    if ((await this.redis.get(playerInGame(payload.personId), '')) === payload.matchId)
      await this.redis.remove(playerInGame(payload.personId));
    await this.redis.remove(liveGameInfo(payload.matchId));
    await this.redis.remove(gameData(payload.matchId));
    // A vanished owner cannot publish its final standings. Return connected clients
    // to the persistent reward screen after the background delivery succeeds.
    await this.redis.publish<LiveMatchUpdate>(liveGameEgress(payload.matchId), { type: 'ended' });
  }
  private permanent(error: unknown) {
    return (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      ['not_found', 'permission_denied', 'invalid_argument', 'malformed'].includes(
        String(error.code)
      )
    );
  }
  flush(): Promise<void> {
    this.running ??= (async () => {
      for (const payload of Object.values(
        await this.redis.hGetAll<FinishOnlineCharacterChallengePayload>(pendingResults)
      )) {
        try {
          await this.finish(payload);
          await this.release(payload);
        } catch (error) {
          if (this.permanent(error)) {
            await this.redis.hDel(pendingResults, payload.matchId);
            await this.redis.hDel(activeChallenges, payload.matchId);
          }
          console.error('Challenge settlement will be retried', payload.matchId, error);
        }
      }
      const pending =
        await this.redis.hGetAll<FinishOnlineCharacterChallengePayload>(pendingResults);
      for (const lease of Object.values(
        await this.redis.hGetAll<ChallengeLease>(activeChallenges)
      )) {
        if (lease.expiresAt > Date.now() || pending[lease.matchId]) continue;
        try {
          const payload: FinishOnlineCharacterChallengePayload = {
            personId: lease.personId,
            challengeId: lease.challengeId,
            matchId: lease.matchId,
            playerScore: lease.playerScore,
            targetScore: lease.targetScore,
            forfeited: true,
          };
          await this.finish(payload);
          await this.release(payload);
        } catch (error) {
          console.error('Expired challenge settlement will be retried', lease.matchId, error);
        }
      }
    })().finally(() => {
      this.running = undefined;
    });
    return this.running;
  }
  start() {
    void this.flush().catch(console.error);
    const timer = setInterval(() => void this.flush().catch(console.error), 5000);
    timer.unref?.();
    return async () => {
      clearInterval(timer);
    };
  }
}
