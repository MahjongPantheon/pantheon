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
import { io as connect } from 'socket.io-client';
import * as parser from '../util/socketParser';

const snapshot: ServerSideServerToClientPayloads['gameSnapshot'] = {
  matchId: '00000000-0000-4000-8000-000000000001',
  players: [1, -1, -2, -3],
  hand: [0, 4, 8, 16, 36, 40, 44, 52, 72, 76, 80, 108, 109, 120],
  handsLengths: { 1: 14, '-1': 13, '-2': 13, '-3': 13 },
  discards: { 1: [12, 24, 28], '-1': [32, 48], '-2': [56, 60], '-3': [64, 68] },
  melds: { 1: [], '-1': [], '-2': [], '-3': [] },
  riichi: { '-1': 0 },
  scores: { 1: 25000, '-1': 24000, '-2': 32000, '-3': 18000 },
  currentRound: 0,
  honbaCount: 0,
  riichiCount: 1,
  currentPlayer: 1,
  currentMoveIdx: 9,
  indicators: [100],
  tilesRemaining: 57,
  drawnTile: { player: 1, tile: 0 },
  isFuriten: false,
  redDora: true,
  discardableTiles: [0, 4, 8, 16],
};

it.each(['websocket', 'polling'])(
  'round-trips game state, broadcasts and acknowledgements over %s as binary',
  async (transport) => {
    const http = createServer();
    const server = new Server(http, { parser: parser.serverParser });
    const frames: unknown[] = [];
    server.on('connection', (socket) => {
      socket.conn.on('packet', ({ type, data }) => {
        if (type === 'message') frames.push(data);
      });
      socket.on('roundTrip', (data, ack) => {
        server.emit('gameSnapshot', data.snapshot);
        ack(data);
      });
    });
    await new Promise<void>((resolve) => {
      http.listen(0, '127.0.0.1', resolve);
    });
    const client = connect(`http://127.0.0.1:${(http.address() as AddressInfo).port}`, {
      parser,
      transports: [transport],
      autoConnect: false,
      reconnection: false,
      forceNew: true,
    });
    try {
      await new Promise<void>((resolve, reject) => {
        client.once('connect', resolve);
        client.once('connect_error', reject);
        client.connect();
      });
      const received = new Promise<unknown>((resolve) => {
        client.once('gameSnapshot', resolve);
      });
      const data = {
        snapshot,
        // Spectator patches use null to delete state; undefined riichi seats must stay unset.
        patch: { drawnTile: null, riichi: [undefined, 0, undefined, 3] },
        optional: undefined,
        message: '南四局 — Привет 👋',
      };
      expect(await client.timeout(2000).emitWithAck('roundTrip', data)).toStrictEqual(data);
      expect(await received).toStrictEqual(snapshot);
      expect(client.io.engine.transport.name).toBe(transport);
      expect(frames).toHaveLength(1);
      expect(Buffer.isBuffer(frames[0])).toBe(true);
    } finally {
      client.disconnect();
      await server.close();
    }
  }
);

it('reduces the encoded size of a representative game snapshot', () => {
  const packet = { type: parser.PacketType.EVENT, nsp: '/', data: ['gameSnapshot', snapshot] };
  const [encoded] = new parser.Encoder().encode(packet);
  const jsonBytes = Buffer.byteLength('2' + JSON.stringify(packet.data));
  expect(encoded.byteLength).toBeLessThan(jsonBytes);
  console.info(
    `Snapshot payload: JSON ${jsonBytes} bytes, MessagePack ${encoded.byteLength} bytes`
  );
});
