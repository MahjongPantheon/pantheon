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

import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { Server } from 'socket.io';
import { io, type Socket } from 'socket.io-client';
import * as parser from '../util/socketParser';
import { vi } from 'vitest';
import { attachConnections } from './attachConnections';
import { RedisClientMock } from '../util/RedisClient';
import { liveGameInfo, playerInGame } from '../util/redisSchema';

it('creates and reconnects a guest without Frey, resumes the same game and blocks event lobby entry', async () => {
  const redis = new RedisClientMock();
  const authorize = vi.fn(async () => false);
  const http = createServer();
  const server = new Server(http, { parser: parser.serverParser });
  attachConnections(server, redis, { authorize });
  await new Promise<void>((resolve) => {
    http.listen(0, '127.0.0.1', resolve);
  });
  const clients: Socket[] = [];
  const client = () => {
    const socket = io(`http://127.0.0.1:${(http.address() as AddressInfo).port}`, {
      parser,
      autoConnect: false,
      reconnection: false,
      forceNew: true,
    });
    clients.push(socket);
    return socket;
  };
  const once = <T>(socket: Socket, event: string) =>
    new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Missing socket event: ' + event)), 2000);
      socket.once(event, (value) => {
        clearTimeout(timer);
        resolve(value);
      });
    });
  const authenticate = (
    socket: Socket,
    credentials: { personId: number; authToken: string },
    probe = false
  ) => {
    const response = once<ServerSideServerToClientPayloads['clientAuthResult']>(
      socket,
      'clientAuthResult'
    );
    socket.once('connect', () => socket.emit('clientAuth', { ...credentials, probe }));
    socket.connect();
    return response;
  };
  try {
    const probe = client();
    const created = await authenticate(probe, { personId: 0, authToken: '' }, true);
    expect(created).toMatchObject({
      success: true,
      personId: expect.any(Number),
      authToken: expect.stringMatching(/^guest:/),
    });
    probe.disconnect();
    const credentials = { personId: created.personId!, authToken: created.authToken! };
    const matchId = '00000000-0000-4000-8000-000000000099';
    await redis.set(playerInGame(credentials.personId), matchId);
    await redis.set(liveGameInfo(matchId), {
      players: [credentials.personId, 1, 2, 3],
      lobbyId: 0,
    });
    for (let reload = 0; reload < 2; reload++) {
      const socket = client();
      const resumed = once<ServerSideServerToClientPayloads['matchReady']>(socket, 'matchReady');
      expect(await authenticate(socket, credentials)).toEqual({ success: true });
      expect(await resumed).toMatchObject({ matchId, players: [credentials.personId, 1, 2, 3] });
      const denied = once(socket, 'enterLobbyFailed');
      socket.emit('enterLobby', { lobby: 12 });
      await denied;
      socket.disconnect();
    }
    expect(authorize).not.toHaveBeenCalled();
    for (const invalid of [
      { personId: -1, authToken: 'bot' },
      { personId: 0, authToken: 'forged' },
    ])
      expect(await authenticate(client(), invalid)).toEqual({ success: false });
    const forged = client();
    expect(
      await authenticate(forged, { ...credentials, authToken: 'guest:' + '0'.repeat(64) })
    ).toEqual({ success: false });
    expect(authorize).not.toHaveBeenCalled();
  } finally {
    clients.forEach((socket) => socket.disconnect());
    await server.close();
  }
});
