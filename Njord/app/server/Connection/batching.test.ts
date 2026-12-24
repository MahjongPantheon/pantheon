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
import { Server } from 'socket.io';
import { io as connect } from 'socket.io-client';
import * as parser from '../../util/socketParser';
import { SocketConnection } from './SocketConnection';
import { socketSnapshot } from '../../tests/socketFixture';
import { batchDelayMs, batchEvent, maxBatchEvents } from '../../../../Common/socket/wire';
import { vi } from 'vitest';

it.each(['websocket', 'polling'])(
  'batches ordered events and snapshot deltas over %s',
  async (transport) => {
    const http = createServer();
    const server = new Server(http, { parser: parser.serverParser });
    const state = socketSnapshot();
    server.on('connection', (socket) => {
      const connection = new SocketConnection(socket);
      socket.on('burst', () => {
        void connection.emit('handReady', { hand: state.hand });
        void connection.emit('gameSnapshot', state);
        void connection.emit('tileTakenByOther', { playerId: -1, takenTile: -1 });
        void connection.emit('gameSnapshot', { ...state, currentPlayer: -1, currentMoveIdx: 1 });
      });
    });
    http.listen(0, '127.0.0.1');
    await once(http, 'listening');
    const client = connect(`http://127.0.0.1:${(http.address() as AddressInfo).port}`, {
      parser,
      transports: [transport],
      autoConnect: false,
      reconnection: false,
    });
    const received: Array<[string, unknown]> = [];
    let frames = 0;
    client.onAny((event, data) => received.push([event, data]));
    try {
      const connected = new Promise<void>((resolve, reject) => {
        client.once('connect', resolve);
        client.once('connect_error', reject);
      });
      client.connect();
      await connected;
      client.io.engine.on('packet', ({ type }) => {
        if (type === 'message') frames++;
      });
      const updated = new Promise<void>((resolve) => {
        client.on('gameSnapshot', (snapshot) => {
          if (snapshot.currentMoveIdx === 1) resolve();
        });
      });
      client.emit('burst');
      await updated;
      expect(received).toEqual([
        ['handReady', { hand: state.hand }],
        ['gameSnapshot', state],
        ['tileTakenByOther', { playerId: -1, takenTile: -1 }],
        ['gameSnapshot', { ...state, currentPlayer: -1, currentMoveIdx: 1 }],
      ]);
      expect(frames).toBe(1);
    } finally {
      client.disconnect();
      await server.close();
    }
  }
);

it('bounds queues, flushes before lifecycle events, and cancels discarded connection work', async () => {
  vi.useFakeTimers();
  const emit = vi.fn();
  const handlers = new Map<string, () => void>();
  const socket = {
    connected: true,
    emit,
    on: (event: string, handler: () => void) => handlers.set(event, handler),
    off: vi.fn(),
  };
  const connection = new SocketConnection(socket as any);
  try {
    for (let index = 0; index < maxBatchEvents; index++)
      await connection.emit('handReady', { hand: [index] });
    expect(emit).toHaveBeenCalledTimes(1);
    expect(emit.mock.calls[0][0]).toBe(batchEvent);
    expect(emit.mock.calls[0][1]).toHaveLength(maxBatchEvents);
    emit.mockClear();
    const hand = [1];
    await connection.emit('handReady', { hand });
    hand.push(2);
    expect(emit).not.toHaveBeenCalled();
    await connection.emit('matchEnded', { matchId: 'done' });
    expect(emit.mock.calls.map(([event]) => event)).toEqual(['handReady', 'matchEnded']);
    expect(emit.mock.calls[0][1]).toEqual({ hand: [1] });
    emit.mockClear();
    await connection.emit('handReady', { hand: [2] });
    handlers.get('disconnect')!();
    await vi.advanceTimersByTimeAsync(batchDelayMs * 2);
    expect(emit).not.toHaveBeenCalled();
    await connection.emit('handReady', { hand: [3] });
    connection.destroy();
    await vi.advanceTimersByTimeAsync(batchDelayMs * 2);
    expect(emit).not.toHaveBeenCalled();
  } finally {
    connection.destroy();
    vi.useRealTimers();
  }
});
