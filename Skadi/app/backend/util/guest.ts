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

import { isGuestId } from '../../../../Common/guests';
import { spectatorMatchPattern } from '../../../../Common/spectator';

export type GuestSession = {
  personId: number;
  authToken: string;
  matchId?: string;
  autoLogin?: boolean;
};
const storageKey = 'skadi.guest';

export function readGuestSession(): GuestSession | undefined {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) ?? 'null') as GuestSession | null;
    if (saved && isGuestId(saved.personId) && /^guest:[a-f0-9]{64}$/.test(saved.authToken))
      return {
        personId: saved.personId,
        authToken: saved.authToken,
        autoLogin: saved.autoLogin !== false,
        ...(saved.matchId && spectatorMatchPattern.test(saved.matchId)
          ? { matchId: saved.matchId }
          : {}),
      };
  } catch {
    /* Local storage may be unavailable. */
  }
  return undefined;
}

export function saveGuestSession(session: GuestSession) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(session));
  } catch {
    /* The current connection can still play without persistent storage. */
  }
}

export function saveGuestMatch(personId: number, matchId?: string) {
  const saved = readGuestSession();
  if (saved?.personId === personId) saveGuestSession({ ...saved, matchId });
}
