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

import { Event, EventType, PlatformType } from 'tsclients/proto/atoms.pb';

type OnlineIds = { tenhouId?: string | null; roninId?: string | null };

export type OnlineIdGetter = (player?: OnlineIds) => string;

export const getOnlineIdGetter = (
  event?: Pick<Event, 'type' | 'platformId'>
): OnlineIdGetter | null => {
  if (event?.type !== EventType.EVENT_TYPE_ONLINE) {
    return null;
  }
  if (event.platformId === PlatformType.PLATFORM_TYPE_RONIN) {
    return (player) => player?.roninId ?? '';
  }
  return (player) => player?.tenhouId ?? '';
};
