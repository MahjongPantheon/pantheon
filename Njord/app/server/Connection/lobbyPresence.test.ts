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
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import { Server, type Socket } from 'socket.io';
import { io as connect } from 'socket.io-client';
import { SocketConnection } from './SocketConnection';

it('uses live lobby rooms, deduplicates tabs and drops switched/disconnected players', async () => {
  const http = createServer();
  const io = new Server(http);
  http.listen(0, '127.0.0.1');
  await once(http, 'listening');
  const url = `http://127.0.0.1:${(http.address() as AddressInfo).port}`;
  const clients: ReturnType<typeof connect>[] = [];
  const connections: SocketConnection[] = [];
  const sockets: Socket[] = [];
  try {
    for (let i = 0; i < 3; i++) {
      const accepted = once(io, 'connection');
      const client = connect(url, { transports: ['websocket'] });
      clients.push(client);
      const [socket] = await accepted;
      sockets.push(socket);
      connections.push(new SocketConnection(socket));
      await connections[i].setLobby(99, i === 2 ? 2 : 1);
    }
    expect(await connections[0].onlineLobbyPlayers(99)).toEqual([1, 2]);
    await connections[2].setLobby(100, 2);
    expect(await connections[0].onlineLobbyPlayers(99)).toEqual([1]);
    expect(await connections[0].onlineLobbyPlayers(100)).toEqual([2]);
    await connections[2].setLobby(99, 2);
    const disconnected = once(sockets[2], 'disconnect');
    clients[2].disconnect();
    await disconnected;
    expect(await connections[0].onlineLobbyPlayers(99)).toEqual([1]);
    await connections[0].setLobby(undefined, 1);
    expect(await connections[1].onlineLobbyPlayers(99)).toEqual([1]);
    await connections[1].setLobby(undefined, 1);
    expect(await connections[1].onlineLobbyPlayers(99)).toEqual([]);
  } finally {
    clients.forEach((client) => client.disconnect());
    await new Promise<void>((resolve) => {
      io.close(() => resolve());
    });
  }
});
