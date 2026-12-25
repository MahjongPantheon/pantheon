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

import type { ApiService } from '../../services/api';
import type { EventData } from 'tsclients/proto/atoms.pb';

type CopyApi = Pick<ApiService, 'getSuperadminFlag' | 'getIsEventAdmin' | 'getEventForEdit'>;

export async function loadEventCopy(
  api: CopyApi,
  personId: number,
  eventId: number
): Promise<EventData | null> {
  const isSuperadmin = await api.getSuperadminFlag(personId);
  if (!isSuperadmin && !(await api.getIsEventAdmin(personId, eventId))) {
    return null;
  }

  // The edit contract contains settings only, without participants, games or event identity.
  const { event } = await api.getEventForEdit(eventId);
  return {
    ...event,
    tournamentPrizes: isSuperadmin ? event.tournamentPrizes : undefined,
    title: `${event.title} [copy]`,
  };
}
