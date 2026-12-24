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

import type { ApiService } from '../services/api';
import type { Event } from 'tsclients/proto/atoms.pb';

export async function loadOwnedEvents(
  api: Pick<ApiService, 'getManagedEventIds' | 'getEvents' | 'getEventStates' | 'getEventsById'>,
  personId: number,
  pageToLoad: number,
  onlyOngoing: boolean,
  pageSize: number
) {
  const ownedIds = await api.getManagedEventIds(personId);
  let pageEvents: Event[];
  let total: number;
  let loadedPage = pageToLoad;
  if (ownedIds.includes(-1)) {
    // -1 === global privileges
    let response = await api.getEvents(pageSize, (loadedPage - 1) * pageSize, false, onlyOngoing);
    total = response.total;
    loadedPage = Math.min(loadedPage, Math.max(1, Math.ceil(total / pageSize)));
    if (loadedPage !== pageToLoad) {
      response = await api.getEvents(pageSize, (loadedPage - 1) * pageSize, false, onlyOngoing);
    }
    pageEvents = response.events;
  } else {
    const states = await api.getEventStates(ownedIds);
    const eventIds = states
      .filter((event) => !onlyOngoing || !event.finished)
      .map((event) => event.id)
      .sort((a, b) => b - a);
    total = eventIds.length;
    loadedPage = Math.min(loadedPage, Math.max(1, Math.ceil(total / pageSize)));
    const pageOffset = (loadedPage - 1) * pageSize;
    const ids = eventIds.slice(pageOffset, pageOffset + pageSize);
    pageEvents = ids.length ? await api.getEventsById(ids) : [];
  }
  return { events: pageEvents, page: loadedPage, totalPages: Math.ceil(total / pageSize) };
}
