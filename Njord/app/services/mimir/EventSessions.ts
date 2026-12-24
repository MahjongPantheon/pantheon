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

import type { IRedisClient } from '../../util/RedisClient';
import type {
  PantheonSessionPayload,
  PantheonTournamentDisconnectPayload,
} from 'tsclients/proto/mimir.pb';
import type { PantheonEvents } from './PantheonClient';
import { MatchOutbox } from '../MatchOutbox';

export const completedSessions = 'njord:completed_event_sessions';
export const tournamentDisconnections = 'njord:tournament_disconnections';

/** Keep each completed event session until Mimir confirms its idempotent import. */
export class EventSessions {
  private running?: Promise<void>;
  private readonly sessions: MatchOutbox<PantheonSessionPayload>;
  constructor(
    private readonly redis: IRedisClient,
    private readonly events: PantheonEvents
  ) {
    this.sessions = new MatchOutbox(redis, completedSessions, (_, data) => events.record(data));
  }

  async enqueue(data: PantheonSessionPayload) {
    if (data.eventId === 0) return;
    await this.sessions.enqueue(data.matchId, data);
  }

  async enqueueDisconnected(data: PantheonTournamentDisconnectPayload) {
    await this.redis.hSet(tournamentDisconnections, data.matchId + ':' + data.playerId, data);
    void this.flush().catch(console.error);
  }

  flush(): Promise<void> {
    this.running ??= this.deliverPending().finally(() => {
      this.running = undefined;
    });
    return this.running;
  }

  private async deliverPending() {
    if (this.events.tournamentDisconnected) {
      for (const [id, data] of Object.entries(
        await this.redis.hGetAll<PantheonTournamentDisconnectPayload>(tournamentDisconnections)
      )) {
        try {
          await this.events.tournamentDisconnected(data);
          await this.redis.hDel(tournamentDisconnections, id);
        } catch (error) {
          console.error('Tournament disconnect notification will retry', id, error);
        }
      }
    }
    await this.sessions.flush();
  }

  start() {
    const run = () => {
      void this.flush().catch(console.error);
    };
    run();
    const timer = setInterval(run, 10_000);
    timer.unref?.();
    return async () => {
      clearInterval(timer);
    };
  }
}
