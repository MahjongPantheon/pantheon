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

import type { Server } from 'socket.io';
import type { IRedisClient } from '../util/RedisClient';
import { SocketConnection } from './Connection/SocketConnection';
import { LobbyManager } from './LobbyManager/LobbyManager';
import { WorkerConnector } from './WorkerConnector/WorkerConnector';
import { LiveGameConnection } from './GameManager/LiveGameConnection';
import type { PantheonEvents } from '../services/mimir/PantheonClient';
import { SpectatorConnections } from './SpectatorConnections';
import { GuestSessions } from './GuestSessions';
import { isGuestId } from '../../../Common/guests';
import type { IFreyClient } from '../services/frey/IFreyClient';
import { FriendlyConnections } from './FriendlyConnections';
import { friendlyProfiles } from '../friendly/profiles';
import type { SpectatorPlayer } from '../../../Common/spectator';

/** Shared by the clustered server and the real-Redis browser integration fixture. */
export function attachConnections(
  io: Server,
  redis: IRedisClient,
  freyClient: IFreyClient,
  events?: PantheonEvents,
  profiles: (ids: number[]) => Promise<SpectatorPlayer[]> = friendlyProfiles(process.env)
) {
  const connector = new WorkerConnector(redis);
  const spectators = new SpectatorConnections(io, redis);
  const guests = new GuestSessions(redis);
  const authorize = (id: number, token: string) =>
    isGuestId(id)
      ? guests.authorize(id, token)
      : id > 0
        ? freyClient.authorize(id, token)
        : Promise.resolve(false);
  io.on('connection', (socket) => {
    if (socket.handshake.auth?.spectator === true) {
      spectators.attach(socket, authorize);
      return;
    }
    console.log('[srv] Client connected', socket.id);
    const connection = new SocketConnection(socket);
    const lobbyMgr = new LobbyManager(connection, connector, redis, events, freyClient);
    const game = new LiveGameConnection(connection, redis, socket.id);
    const friendly = new FriendlyConnections(connection, redis, socket.id, profiles, (id) =>
      game.join(id)
    );
    lobbyMgr.onMatchReady(async (gameId) => {
      await game.join(gameId);
    });

    Promise.all([lobbyMgr.handleLobbyEvents(), friendly.start()])
      .then(([stopLobby, stopFriendly]) => {
        socket.on('disconnect', () => {
          console.log('[srv] Client disconnected', socket.id);
          void stopLobby();
          void stopFriendly();
        });
      })
      .catch((e) => console.error(e));

    const authTimer = setTimeout(() => {
      connection.emit('clientAuthResult', { success: false }).then(() => connection.destroy());
    }, 30_000);

    socket.on('disconnect', () => clearTimeout(authTimer));

    let authenticated = false;
    let authenticating = false;
    connection.on('clientAuth', async (data) => {
      if (authenticated || authenticating) return;
      if (!data || !Number.isSafeInteger(data.personId) || typeof data.authToken !== 'string') {
        await connection.emit('clientAuthResult', { success: false });
        return;
      }
      let { personId, authToken } = data;
      const probe = data.probe === true;
      authenticating = true;
      clearTimeout(authTimer);
      try {
        const credentials = personId === 0 && authToken === '' ? await guests.create() : undefined;
        if (credentials) ({ personId, authToken } = credentials);
        else if (!(await authorize(personId, authToken))) throw new Error('Authorization failed');
        authenticated = true;
        lobbyMgr.setPersonId(personId);
        game.setPersonId(personId);
        friendly.setPersonId(personId);
        await connection.emit('clientAuthResult', { success: true, ...(credentials ?? {}) });
        if (!probe)
          await game.resume(
            typeof data.matchId === 'string' &&
              data.matchId.length > 0 &&
              data.matchId.length <= 128
              ? data.matchId
              : undefined
          );
      } catch {
        await connection.emit('clientAuthResult', { success: false });
      } finally {
        authenticating = false;
      }
    });
  });
}
