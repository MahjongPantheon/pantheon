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

import type { DisconnectReason, Socket } from 'socket.io';
import {
  batchableEvents,
  batchDelayMs,
  batchEvent,
  maxBatchEvents,
} from '../../../../Common/socket/wire';
import { snapshotEvent, SnapshotSender } from '../../../../Common/socket/snapshot';
import type {
  Connection,
  InferClientEventName,
  InferClientListener,
  InferServerEventName,
  InferServerPayload,
} from './Connection';

export class SocketConnection implements Connection {
  private readonly snapshots = new SnapshotSender();
  private readonly pending: Array<[string, unknown]> = [];
  private batchTimer?: ReturnType<typeof setTimeout>;
  private readonly clearPending = () => {
    clearTimeout(this.batchTimer);
    this.batchTimer = undefined;
    this.pending.length = 0;
    this.snapshots.clear();
  };
  private lobbyRoom?: string;
  public async setLobby(lobby: number | undefined, personId: number) {
    const room = lobby === undefined ? undefined : 'chat-lobby:' + lobby;
    if (this.lobbyRoom && this.lobbyRoom !== room) await this._socket.leave(this.lobbyRoom);
    this.lobbyRoom = room;
    this._socket.data.lobbyPlayerId = personId;
    if (room) await this._socket.join(room);
  }
  public async onlineLobbyPlayers(lobby: number) {
    const sockets = await this._socket.nsp.in('chat-lobby:' + lobby).fetchSockets();
    return [
      ...new Set(
        sockets
          .map((socket) => socket.data.lobbyPlayerId as number)
          .filter((id) => Number.isSafeInteger(id) && id > 0)
      ),
    ].sort((a, b) => a - b);
  }
  protected _socket: Socket<ServerSideClientToServerListeners, ServerSideServerToClientPayloads>;
  protected _cleanupCb: Array<() => void> = [];

  constructor(socket: Socket<ServerSideClientToServerListeners, ServerSideServerToClientPayloads>) {
    this._socket = socket;
    socket.on('disconnect', this.clearPending);
    this._cleanupCb.push(() => socket.off('disconnect', this.clearPending));
  }

  public onDisconnecting(listener: (reason: DisconnectReason, description: any) => void) {
    this._socket.on('disconnecting', listener);
    this._cleanupCb.push(() => {
      this._socket.off('disconnecting', listener);
    });
  }

  public onDisconnected(listener: (reason: DisconnectReason, description: any) => void) {
    this._socket.on('disconnect', listener);
    this._cleanupCb.push(() => {
      this._socket.off('disconnect', listener);
    });
  }

  public onError(listener: (err: Error) => void) {
    this._socket.on('error', listener);
    this._cleanupCb.push(() => {
      this._socket.off('error', listener);
    });
  }

  public on<T extends keyof ServerSideClientToServerListeners>(
    event: InferClientEventName<T>,
    listener: InferClientListener<T>
  ) {
    console.log('Listening to event', event, this._socket.id);
    this._socket.on(event, listener as any);
    this._cleanupCb.push(() => {
      this._socket.off(event, listener);
    });
  }

  public async emit<T extends keyof ServerSideServerToClientPayloads>(
    event: InferServerEventName<T>,
    data: InferServerPayload<T>
  ) {
    let outgoing: [string, unknown] = [event, data];
    if (event === 'gameSnapshot')
      outgoing = [snapshotEvent, this.snapshots.encode(data as Record<string, unknown>)];
    else if (batchableEvents.has(event)) outgoing = [event, structuredClone(data)];
    if (batchableEvents.has(outgoing[0])) {
      this.pending.push(outgoing);
      if (this.pending.length >= maxBatchEvents) this.flush();
      else if (!this.batchTimer) {
        this.batchTimer = setTimeout(() => this.flush(), batchDelayMs);
        this.batchTimer.unref?.();
      }
    } else {
      // Auth, lifecycle and latency traffic must never wait behind a batch.
      this.flush();
      this.write(outgoing);
      if (event === 'matchEnded') this.snapshots.clear();
    }
  }

  private flush() {
    clearTimeout(this.batchTimer);
    this.batchTimer = undefined;
    if (!this.pending.length) return;
    const batch = this.pending.splice(0);
    if (this._socket.connected) this.write(batch.length === 1 ? batch[0] : [batchEvent, batch]);
  }

  private write([event, data]: [string, unknown]) {
    // Transport events are decoded into the existing typed domain events.
    (this._socket as Socket).emit(event, data);
  }

  public destroy() {
    this.clearPending();
    this._cleanupCb.forEach((cb) => cb());
  }
}
