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

import { GetGamingRatings } from 'tsclients/proto/mimir.pb';
import { replayProfiles } from '../services/replay/ReplayFiles';
import type { SpectatorPlayer } from '../../../Common/spectator';

export function friendlyProfiles(env: Record<string, string | undefined>) {
  const load = replayProfiles(env);
  return async (ids: number[]): Promise<SpectatorPlayer[]> => {
    const registered = ids.filter((id) => id > 0);
    const [players, ratings] = await Promise.all([
      load(ids),
      registered.length
        ? GetGamingRatings(
            { personIds: registered },
            {
              prefix: '/v2',
              baseURL: env.MIMIR_URL_INTERNAL ?? 'http://mimir.pantheon.internal',
              rpcTransport: (url, options) =>
                fetch(url, { ...options, signal: AbortSignal.timeout(10000) }),
            }
          )
        : { ratings: [] },
    ]);
    return players.map((player) => ({
      ...player,
      onlineRating: ratings.ratings.find((rating) => rating.personId === player.id),
    }));
  };
}
