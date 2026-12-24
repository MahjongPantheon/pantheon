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

import type { DisconnectReason } from 'socket.io';

export type InferClientEventName<Ev extends keyof ServerSideClientToServerListeners> =
  Ev extends keyof ServerSideClientToServerListeners ? Ev : never;
export type InferClientListener<Ev extends keyof ServerSideClientToServerListeners> =
  Ev extends keyof ServerSideClientToServerListeners
    ? ServerSideClientToServerListeners[Ev]
    : never;

export type InferServerEventName<Ev extends keyof ServerSideServerToClientPayloads> =
  Ev extends keyof ServerSideServerToClientPayloads ? Ev : never;
export type InferServerPayload<Ev extends keyof ServerSideServerToClientPayloads> =
  Ev extends keyof ServerSideServerToClientPayloads ? ServerSideServerToClientPayloads[Ev] : never;

export interface Connection {
  setLobby(lobby: number | undefined, personId: number): Promise<void>;
  onlineLobbyPlayers(lobby: number): Promise<number[]>;
  on<T extends keyof ServerSideClientToServerListeners>(
    event: InferClientEventName<T>,
    listener: InferClientListener<T>
  ): void;

  emit<T extends keyof ServerSideServerToClientPayloads>(
    event: InferServerEventName<T>,
    data: InferServerPayload<T>
  ): Promise<void>;

  onDisconnecting(listener: (reason: DisconnectReason, description: any) => void): void;
  onDisconnected(listener: (reason: DisconnectReason, description: any) => void): void;
  onError(listener: (err: Error) => void): void;

  destroy(): void;
}
