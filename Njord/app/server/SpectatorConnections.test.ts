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
import * as parser from '../util/socketParser';
import { io as connect, type Socket as ClientSocket } from 'socket.io-client';
import { vi } from 'vitest';
import { attachConnections } from './attachConnections';
import { SpectatorConnections } from './SpectatorConnections';
import { RedisClientMock } from '../util/RedisClient';
import { SpectatorFeed } from '../services/spectator/SpectatorFeed';
import { playerInGame } from '../util/redisSchema';
import type {
  SpectatorClientEvents,
  SpectatorServerEvents,
  SpectatorTable,
} from '../../../Common/spectator';

it('requires authentication and never resumes a player session or installs game commands on a spectator socket', async () => {
  const redis = new RedisClientMock();
  const matchId = '00000000-0000-4000-8000-000000000001';
  const state: SpectatorTable = {
    round: 0,
    honba: 0,
    redDora: true,
    tonpuusen: false,
    frame: {
      hands: [[0], [4], [8], [12]],
      discards: [[], [], [], []],
      melds: [[], [], [], []],
      scores: [25000, 25000, 25000, 25000],
      indicators: [16],
      remaining: 70,
      turn: 0,
      obtained: [[], [], [], []],
      riichi: [],
      riichiSticks: 0,
    },
  };
  const feed = new SpectatorFeed(
    redis,
    matchId,
    42,
    [1, 2, 3, 4].map((id) => ({ id, name: `Player ${id}` })),
    0
  );
  await feed.open();
  await feed.append(state);
  await redis.set(playerInGame(99), 'private-playing-session');
  const get = vi.spyOn(redis, 'get');
  const http = createServer();
  const io = new Server(http, { parser: parser.serverParser });
  attachConnections(io, redis, { authorize: async (id, token) => id === 99 && token === 'test' });
  await new Promise<void>((resolve) => {
    http.listen(0, '127.0.0.1', resolve);
  });
  const socket: ClientSocket<SpectatorServerEvents, SpectatorClientEvents> = connect(
    `http://127.0.0.1:${(http.address() as AddressInfo).port}`,
    {
      parser,
      auth: { spectator: true },
      transports: ['websocket'],
      autoConnect: false,
    }
  );
  const games = vi.fn();
  const statuses = vi.fn();
  const playing = vi.fn();
  socket.on('spectatorGames', games);
  socket.on('spectatorStatus', statuses);
  // Deliberately attempt to subscribe to player-only output from the same authenticated account.
  (socket as unknown as { on(name: string, fn: () => void): void }).on('matchReady', playing);
  try {
    await new Promise<void>((resolve, reject) => {
      socket.once('connect', resolve);
      socket.once('connect_error', reject);
      socket.connect();
    });
    socket.emit('spectatorList', { lobbyId: 42 });
    socket.emit('spectatorJoin', { matchId });
    await new Promise((resolve) => {
      setTimeout(resolve, 30);
    });
    expect(games).not.toHaveBeenCalled();
    expect(statuses).not.toHaveBeenCalled();
    const authenticated = new Promise<{ success: boolean }>((resolve) => {
      socket.once('clientAuthResult', resolve);
    });
    socket.emit('clientAuth', { personId: 99, authToken: 'test' });
    expect(await authenticated).toEqual({ success: true });
    socket.emit('spectatorList', { lobbyId: 42 });
    socket.emit('spectatorJoin', { matchId });
    await vi.waitFor(() => expect(statuses).toHaveBeenCalled());
    expect(statuses.mock.calls[0][0].entry.state.frame.hands).toEqual(state.frame.hands);
    expect(games.mock.calls[0][0].games).toHaveLength(1);
    expect(playing).not.toHaveBeenCalled();
    expect(get).not.toHaveBeenCalledWith(playerInGame(99), expect.anything());
    const serverSocket = [...io.sockets.sockets.values()][0];
    for (const event of [
      'gameReady',
      'discardTile',
      'requestMatchmaking',
      'syncGame',
      'decisionPresented',
    ])
      expect(serverSocket.listeners(event)).toHaveLength(0);
  } finally {
    socket.disconnect();
    await io.close();
  }
});

it('refreshes a waiting room delay at first deal and interrupts an abandoned broadcast after its released tail', async () => {
  vi.useFakeTimers();
  vi.setSystemTime(100_000);
  const redis = new RedisClientMock();
  const matchId = '00000000-0000-4000-8000-000000000002';
  const feed = new SpectatorFeed(redis, matchId, 42, [], 300, async () => 900);
  await feed.open();
  const server = new Server(createServer(), { parser: parser.serverParser });
  const connections = new SpectatorConnections(server, redis);
  const emit = vi.fn();
  const viewer = { socket: { emit }, sequence: 0, at: 0 };
  const room = {
    game: { matchId, lobbyId: 42, players: [], delaySeconds: 300 },
    viewers: new Set([viewer]),
  };
  const access = connections as unknown as {
    rooms: Map<string, typeof room>;
    poll(): Promise<void>;
  };
  access.rooms.set(matchId, room);
  try {
    const state: SpectatorTable = {
      round: 0,
      honba: 0,
      redDora: true,
      tonpuusen: false,
      frame: {
        hands: [[0], [4], [8], [12]],
        discards: [[], [], [], []],
        melds: [[], [], [], []],
        scores: [25000, 25000, 25000, 25000],
        indicators: [16],
        remaining: 70,
        turn: 0,
        obtained: [[], [], [], []],
        riichi: [],
        riichiSticks: 0,
      },
    };
    await feed.append(state);
    await access.poll();
    expect(room.game.delaySeconds).toBe(900);
    vi.setSystemTime(1_000_000);
    await access.poll();
    expect(viewer.sequence).toBe(1);
    vi.setSystemTime(1_001_000);
    await feed.append({ ...state, honba: 1 });
    await access.poll();
    expect(viewer.sequence).toBe(1);
    expect(emit).not.toHaveBeenCalledWith('spectatorEntries', expect.anything());
    vi.setSystemTime(1_901_000);
    await access.poll();
    expect(viewer.sequence).toBe(2);
    vi.setSystemTime(2_022_000);
    await access.poll();
    expect(emit).toHaveBeenCalledWith('spectatorStatus', { status: 'interrupted', lobbyId: 42 });
    expect(room.viewers.size).toBe(0);
  } finally {
    server.engine.emit('close');
    vi.useRealTimers();
  }
});
