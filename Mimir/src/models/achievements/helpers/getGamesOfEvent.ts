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

import { SessionEntity } from '../../../entities/Session.entity';
import { Model } from '../../../models/Model';
import { SessionModel } from '../../../models/SessionModel';
import { Repository } from '../../../services/Repository';
import { SessionStatus } from 'tsclients/proto/atoms.pb';

const gamesCache: Map<number, { lastCalc: Date; games: SessionEntity[] }> = new Map();

function cleanup() {
  const delEvents: number[] = [];
  gamesCache.forEach((stat, eventId) => {
    // 2 minutes cache to avoid repeated fetching during single run
    if (stat.lastCalc.getTime() < new Date().getTime() - 1000 * 60 * 2) {
      delEvents.push(eventId);
    }
  });

  delEvents.forEach((id) => {
    gamesCache.delete(id);
  });
}

export async function getGamesOfEvent(eventId: number, repo: Repository) {
  cleanup();
  if (gamesCache.has(eventId)) {
    return gamesCache.get(eventId)!.games;
  }
  const sessionModel = Model.getModel(repo, SessionModel);
  const games = await sessionModel.findByEventAndStatus(
    [eventId],
    [SessionStatus.SESSION_STATUS_FINISHED]
  );
  gamesCache.set(eventId, { lastCalc: new Date(), games });
  return games;
}
