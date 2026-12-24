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

import { io } from 'socket.io-client';
import * as parser from './socketParser';
import { isGuestId } from '../../../../Common/guests';

/** Use the game server's temporary identity store, without calling Frey. */
export function guestSession(
  personId = 0,
  authToken = '',
  url = import.meta.env.VITE_NJORD_URL
): Promise<{ personId: number; authToken: string }> {
  return new Promise((resolve, reject) => {
    const socket = io(url, { parser, autoConnect: false, reconnection: false });
    let settled = false;
    const timer = setTimeout(() => {
      settled = true;
      socket.disconnect();
      reject(new Error('Guest login timed out'));
    }, 15_000);
    const finish = (error?: Error, credentials?: { personId: number; authToken: string }) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      socket.disconnect();
      if (error) reject(error);
      else resolve(credentials!);
    };
    socket.on('connect_error', () => finish(new Error('Guest login failed')));
    socket.on('connect', () => socket.emit('clientAuth', { personId, authToken, probe: true }));
    socket.on(
      'clientAuthResult',
      (result: ServerSideServerToClientPayloads['clientAuthResult']) => {
        const credentials = {
          personId: result.personId ?? personId,
          authToken: result.authToken ?? authToken,
        };
        if (
          !result.success ||
          !isGuestId(credentials.personId) ||
          !/^guest:[a-f0-9]{64}$/.test(credentials.authToken)
        )
          finish(new Error('Guest login failed'));
        else finish(undefined, credentials);
      }
    );
    socket.connect();
  });
}
