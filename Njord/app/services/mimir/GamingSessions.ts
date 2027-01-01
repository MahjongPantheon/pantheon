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
  RecordGamingSession,
  RecordFriendlySession,
  RecordPracticeSession,
  GetGamingRatings,
} from 'tsclients/proto/mimir.pb';
import type { RecordOnlineSessionPayload } from 'tsclients/proto/frey.pb';
import type { ClientConfiguration } from 'twirpscript';
import type { IRedisClient } from '../../util/RedisClient';

export const pendingGamingSessions = 'njord:completed_gaming_sessions';
export const pendingFriendlySessions = 'njord:completed_friendly_sessions';
export const pendingPracticeSessions = 'njord:completed_practice_sessions';

/** Retain history and ranked awards until acknowledged; old workers cannot consume unranked jobs. */
export class GamingSessions {
  private readonly configuration: ClientConfiguration;
  private running?: Promise<void>;
  constructor(
    env: Record<string, string | undefined>,
    private readonly redis?: IRedisClient
  ) {
    this.configuration = {
      prefix: '/v2',
      baseURL: env.MIMIR_URL_INTERNAL ?? env.MIMIR_URL ?? 'http://mimir.pantheon.internal',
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
  async getRatings(personIds: number[]) {
    const registered = personIds.filter((id) => id > 0);
    return registered.length
      ? (await GetGamingRatings({ personIds: registered }, this.configuration)).ratings
      : [];
  }
  async record(payload: RecordOnlineSessionPayload) {
    const pending = payload.practice
      ? pendingPracticeSessions
      : payload.friendly
        ? pendingFriendlySessions
        : pendingGamingSessions;
    await this.redis?.hSet(pending, payload.matchId, payload);
    const result = await (
      payload.practice
        ? RecordPracticeSession
        : payload.friendly
          ? RecordFriendlySession
          : RecordGamingSession
    )(payload, this.configuration);
    await this.redis?.hDel(pending, payload.matchId);
    return result.changes;
  }
  flush(): Promise<void> {
    this.running ??= (async () => {
      for (const key of [pendingGamingSessions, pendingFriendlySessions, pendingPracticeSessions]) {
        const pending = (await this.redis?.hGetAll<RecordOnlineSessionPayload>(key)) ?? {};
        for (const saved of Object.values(pending)) {
          const payload =
            key === pendingPracticeSessions
              ? { ...saved, practice: true }
              : key === pendingFriendlySessions
                ? { ...saved, friendly: true }
                : saved;
          try {
            await this.record(payload);
          } catch (error) {
            console.error('Gaming session recording will be retried', payload.matchId, error);
          }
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
