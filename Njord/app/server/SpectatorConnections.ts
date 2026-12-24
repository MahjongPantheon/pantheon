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

import type { Server, Socket } from 'socket.io';
import type { IRedisClient } from '../util/RedisClient';
import { SpectatorReader } from '../services/spectator/SpectatorFeed';
import type { SpectatorGame } from '../../../Common/spectator';
import { isGuestId } from '../../../Common/guests';

type Viewer = { socket: Socket; sequence: number; at: number };
type Room = { game: SpectatorGame; viewers: Set<Viewer> };

/** Shared polling per watched table; viewer sockets never install player command handlers. */
export class SpectatorConnections {
  private readonly reader: SpectatorReader;
  private readonly rooms = new Map<string, Room>();
  private polling = false;
  constructor(io: Server, redis: IRedisClient) {
    this.reader = new SpectatorReader(redis);
    const timer = setInterval(() => {
      void this.poll();
    }, 500);
    timer.unref();
    io.engine.on('close', () => clearInterval(timer));
  }
  private async poll() {
    if (this.polling) return;
    this.polling = true;
    try {
      await Promise.all(
        [...this.rooms.values()].map(async (room) => {
          try {
            const waiting = [...room.viewers].filter((viewer) => viewer.sequence === 0);
            if (waiting.length) {
              const status = await this.reader.join(room.game.matchId);
              // The event delay is frozen at the first deal, after a room can already exist.
              if (status.status === 'waiting' || status.status === 'watching')
                room.game = status.game;
              for (const viewer of waiting) {
                if (!room.viewers.has(viewer)) continue;
                viewer.socket.emit('spectatorStatus', status);
                if (status.status === 'watching') {
                  viewer.sequence = status.entry.sequence;
                  viewer.at = status.entry.at;
                } else if (status.status === 'ended' || status.status === 'unavailable')
                  room.viewers.delete(viewer);
              }
            }
            const active = [...room.viewers].filter((viewer) => viewer.sequence > 0);
            if (active.length) {
              const first = active.reduce((a, b) => (a.sequence < b.sequence ? a : b));
              const entries = await this.reader.entries(
                room.game.matchId,
                first.at,
                first.sequence,
                room.game.delaySeconds
              );
              if (
                !entries.length &&
                Date.now() > first.at + room.game.delaySeconds * 1000 + 120_000
              ) {
                const status = await this.reader.join(room.game.matchId);
                if (status.status === 'ended') {
                  for (const viewer of active) {
                    viewer.socket.emit('spectatorStatus', {
                      status: 'interrupted',
                      lobbyId: room.game.lobbyId,
                    });
                    room.viewers.delete(viewer);
                  }
                }
              }
              for (const viewer of active) {
                if (!room.viewers.has(viewer)) continue;
                const next = entries.filter((entry) => entry.sequence > viewer.sequence);
                if (!next.length) continue;
                viewer.socket.emit('spectatorEntries', {
                  matchId: room.game.matchId,
                  entries: next,
                });
                viewer.sequence = next.at(-1)!.sequence;
                viewer.at = next.at(-1)!.at;
                if (
                  next.some((entry) => entry.state?.ended === true || entry.patch?.ended === true)
                )
                  room.viewers.delete(viewer);
              }
            }
            if (!room.viewers.size && this.rooms.get(room.game.matchId) === room)
              this.rooms.delete(room.game.matchId);
          } catch {
            for (const viewer of room.viewers)
              viewer.socket.emit('spectatorError', {
                message: 'Broadcast connection interrupted. Reconnecting…',
              });
          }
        })
      );
    } finally {
      this.polling = false;
    }
  }
  attach(socket: Socket, authorize: (id: number, token: string) => Promise<boolean>) {
    let authenticated = false;
    let authenticating = false;
    let revision = 0;
    let viewer: Viewer | undefined;
    let room: Room | undefined;
    let lastList = -Infinity;
    let lastJoin = -Infinity;
    const leave = () => {
      revision++;
      if (viewer && room) {
        room.viewers.delete(viewer);
        if (!room.viewers.size && this.rooms.get(room.game.matchId) === room)
          this.rooms.delete(room.game.matchId);
      }
      viewer = undefined;
      room = undefined;
    };
    const timeout = setTimeout(() => {
      if (!authenticated) socket.disconnect(true);
    }, 30_000);
    timeout.unref();
    socket.on('clientAuth', async (data: unknown) => {
      if (authenticated || authenticating) return;
      authenticating = true;
      const credentials = data as { personId?: number; authToken?: string } | null;
      try {
        if (
          !Number.isSafeInteger(credentials?.personId) ||
          (credentials!.personId! <= 0 && !isGuestId(credentials!.personId!)) ||
          !credentials?.authToken ||
          typeof credentials.authToken !== 'string'
        )
          throw new Error('Invalid credentials');
        authenticated = await authorize(credentials.personId!, credentials.authToken);
        socket.emit('clientAuthResult', { success: authenticated });
        if (!authenticated) socket.disconnect(true);
        clearTimeout(timeout);
      } catch {
        socket.emit('clientAuthResult', { success: false });
        socket.disconnect(true);
      } finally {
        authenticating = false;
      }
    });
    socket.on('spectatorList', async (data: { lobbyId?: number } | null) => {
      if (!authenticated || Date.now() - lastList < 1000) return;
      lastList = Date.now();
      try {
        const lobbyId = data?.lobbyId;
        if (!Number.isSafeInteger(lobbyId) || lobbyId! < 0) throw new Error('Invalid lobby');
        socket.emit('spectatorGames', { lobbyId, ...(await this.reader.lobby(lobbyId!)) });
      } catch {
        socket.emit('spectatorError', { message: 'Unable to load ongoing games.' });
      }
    });
    socket.on('spectatorJoin', async (data: { matchId?: string } | null) => {
      if (!authenticated || Date.now() - lastJoin < 500) return;
      lastJoin = Date.now();
      leave();
      const generation = revision;
      try {
        const status = await this.reader.join(
          typeof data?.matchId === 'string' ? data.matchId : ''
        );
        if (generation !== revision || !socket.connected) return;
        socket.emit('spectatorStatus', status);
        if (status.status !== 'waiting' && status.status !== 'watching') return;
        const found = this.rooms.get(status.game.matchId);
        room = found ?? { game: status.game, viewers: new Set() };
        room.game = status.game;
        this.rooms.set(status.game.matchId, room);
        viewer = {
          socket,
          sequence: status.status === 'watching' ? status.entry.sequence : 0,
          at: status.status === 'watching' ? status.entry.at : 0,
        };
        room.viewers.add(viewer);
      } catch {
        socket.emit('spectatorError', { message: 'Unable to join this broadcast.' });
      }
    });
    socket.on('spectatorLeave', leave);
    socket.on('disconnect', () => {
      clearTimeout(timeout);
      leave();
    });
  }
}
