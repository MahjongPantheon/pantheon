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

import type {
  Connection,
  InferClientEventName,
  InferClientListener,
  InferServerEventName,
  InferServerPayload,
} from './Connection';
import { DisconnectReason } from 'socket.io';

export class ConnectionMock implements Connection {
  public lobbyPlayers: number[] = [];
  public async setLobby(_lobby: number | undefined, _personId: number) {}
  public async onlineLobbyPlayers(_lobby: number) {
    return this.lobbyPlayers;
  }
  protected _clientListeners: Partial<
    Record<
      keyof ServerSideClientToServerListeners,
      Array<ServerSideClientToServerListeners[keyof ServerSideClientToServerListeners]>
    >
  > = {};
  protected _serverListeners: Partial<
    Record<
      keyof ServerSideServerToClientPayloads,
      Array<
        (
          data: ServerSideServerToClientPayloads[keyof ServerSideServerToClientPayloads]
        ) => Promise<void>
      >
    >
  > = {};
  protected _onDisconnected?: (reason: DisconnectReason, description?: any) => void;
  protected _onDisconnecting?: (reason: DisconnectReason, description?: any) => void;
  protected _onError?: (err: Error) => void;
  protected _cleanupCb: Array<() => void> = [];

  public async triggerClientEvent<T extends keyof ServerSideClientToServerListeners>(
    event: InferClientEventName<T>,
    data: Parameters<InferClientListener<T>>
  ) {
    if (!this._clientListeners[event]) {
      throw new Error('No client listeners defined for event ' + event);
    }
    for (const listener of this._clientListeners[event]) {
      // Event contracts return void, but test handlers can still return asynchronous work.
      const invoke = listener as (...args: Parameters<InferClientListener<T>>) => unknown;
      await Promise.resolve(invoke(...data));
    }
  }

  public on<T extends keyof ServerSideClientToServerListeners>(
    event: InferClientEventName<T>,
    listener: InferClientListener<T>
  ) {
    if (!this._clientListeners[event]) {
      this._clientListeners[event] = [];
    }
    this._clientListeners[event].push(listener);
    this._cleanupCb.push(() => {
      if (!this._clientListeners[event]) {
        return;
      }
      this._clientListeners[event] = this._clientListeners[event].filter((l) => l !== listener);
    });
  }

  public onServerEvent<T extends keyof ServerSideServerToClientPayloads>(
    event: InferServerEventName<T>,
    listener: (data: InferServerPayload<T>) => Promise<void>
  ) {
    if (!this._serverListeners[event]) {
      this._serverListeners[event] = [];
    }
    this._serverListeners[event].push(listener as any);
    this._cleanupCb.push(() => {
      if (!this._serverListeners[event]) {
        return;
      }
      this._serverListeners[event] = this._serverListeners[event].filter((l) => l !== listener);
    });
  }

  public async emit<T extends keyof ServerSideServerToClientPayloads>(
    event: InferServerEventName<T>,
    data: InferServerPayload<T>
  ) {
    if (!this._serverListeners[event]) {
      throw new Error('No server listeners defined for event ' + event);
    }
    for (const listener of this._serverListeners[event]) {
      await listener(data);
    }
  }

  public onDisconnecting(listener: (reason: DisconnectReason, description?: any) => void) {
    this._onDisconnecting = listener;
  }

  public onDisconnected(listener: (reason: DisconnectReason, description?: any) => void) {
    this._onDisconnected = listener;
  }

  public onError(listener: (err: Error) => void) {
    this._onError = listener;
  }

  public triggerDisconnecting(reason: DisconnectReason) {
    this._onDisconnecting?.(reason);
  }

  public triggerDisconnected(reason: DisconnectReason) {
    this._onDisconnected?.(reason);
  }

  public triggerError(err: Error) {
    this._onError?.(err);
  }

  public destroy() {
    this._cleanupCb.forEach((cb) => cb());
  }
}
