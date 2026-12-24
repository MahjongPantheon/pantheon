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

import type { Middleware } from 'twirpscript';
import type { IncomingMessage } from 'node:http';
import { AsyncLocalStorage } from 'node:async_hooks';
import { ChangeSetType, type FlushEventArgs } from '@mikro-orm/core';
import type { Context } from '../context.js';
import { PantheonTournamentEntity } from '../entities/PantheonTournament.entity.js';
import { EventEntity } from '../entities/Event.entity.js';
import { SessionEntity } from '../entities/Session.entity.js';
import { EventRegisteredPlayersEntity } from '../entities/EventRegisteredPlayers.entity.js';
import { PlatformType } from 'tsclients/proto/atoms.pb.js';
import { isOnlineTournament } from '../../../Common/pantheonTournament.js';
import { TournamentChanges } from '../services/TournamentChanges.js';

const tracking = new AsyncLocalStorage<{ changed: boolean }>();

export class TournamentChangeSubscriber {
  afterFlush({ uow }: FlushEventArgs) {
    const request = tracking.getStore();
    if (!request) return;
    request.changed ||= uow.getChangeSets().some(({ entity, payload, type }) => {
      if (entity instanceof PantheonTournamentEntity) {
        // Lease renewal and live round progress must not wake discovery again.
        return (
          type !== ChangeSetType.UPDATE ||
          Object.keys(payload).some((key) =>
            ['seatingId', 'phase', 'tables', 'readyPlayers', 'readyDeadline'].includes(key)
          )
        );
      }
      if (
        !(
          entity instanceof EventEntity ||
          entity instanceof SessionEntity ||
          entity instanceof EventRegisteredPlayersEntity
        )
      )
        return false;
      const event = entity instanceof EventEntity ? entity : entity.event;
      if (
        !isOnlineTournament(event) ||
        event.onlinePlatform !== PlatformType.PLATFORM_TYPE_PANTHEON
      )
        return false;
      if (entity instanceof SessionEntity) return 'status' in payload;
      return true;
    });
  }
}

/** Request completion follows the owning model's flushes and outer transaction commit. */
export function tournamentChanges(): Middleware<Context, IncomingMessage> {
  return async (_req, ctx, next) => {
    if (!ctx.repository.config.pantheonAddonEnabled) return next();
    return tracking.run({ changed: false }, async () => {
      const result = await next();
      if (result.statusCode === 200 && tracking.getStore()!.changed)
        new TournamentChanges(ctx.repository.config).notifyEventually();
      return result;
    });
  };
}
