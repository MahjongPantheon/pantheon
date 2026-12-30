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

import type { Connection } from './Connection/Connection';
import type { IRedisClient } from '../util/RedisClient';
import {
  FriendlyRooms,
  FriendlyRoomError,
  publicFriendlyRoom,
  friendlyUpdates,
  friendlyLaunchQueue,
  friendlyLaunchRequests,
  type StoredFriendlyRoom,
} from '../friendly/FriendlyRooms';
import { friendlyRoomPattern } from '../../../Common/friendlyMatch';
import type { SpectatorPlayer } from '../../../Common/spectator';
import {
  lobbyEventsEgress,
  playerInGame,
  liveGameInfo,
  type LiveMatchInfo,
  type LobbyEventsEgressType,
} from '../util/redisSchema';

export class FriendlyConnections {
  private readonly rooms: FriendlyRooms;
  private roomId?: string;
  private personId?: number;
  private heartbeat?: ReturnType<typeof setInterval>;
  private serial = Promise.resolve();
  constructor(
    private readonly socket: Connection,
    private readonly redis: IRedisClient,
    private readonly connectionId: string,
    private readonly profiles: (ids: number[]) => Promise<SpectatorPlayer[]>,
    private readonly joinGame: (id: string) => Promise<void>
  ) {
    this.rooms = new FriendlyRooms(redis);
    const profile = async () => {
      const person = (await profiles([this.personId!])).find((p) => p.id === this.personId);
      if (!person) throw new FriendlyRoomError('unavailable');
      return person;
    };
    socket.on('createFriendlyRoom', () =>
      this.run(async () => {
        const room = await this.rooms.create(this.personId!, connectionId, profile);
        this.roomId = room.id;
        this.watchRoom();
        await this.deliver(room);
      })
    );
    socket.on('joinFriendlyRoom', (data) =>
      this.run(async () => {
        if (!friendlyRoomPattern.test(data?.roomId ?? '')) throw new FriendlyRoomError('missing');
        const room = await this.rooms.join(
          data.roomId,
          this.personId!,
          connectionId,
          profile,
          true
        );
        this.roomId = room.id;
        this.watchRoom();
        await this.deliver(room);
      })
    );
    socket.on('setFriendlyReady', (data) =>
      this.run(async () => {
        if (data?.roomId !== this.roomId || typeof data?.ready !== 'boolean')
          throw new FriendlyRoomError('missing');
        await this.deliver(
          await this.rooms.ready(data.roomId, this.personId!, connectionId, data.ready)
        );
      })
    );
    socket.on('setFriendlyBot', (data) =>
      this.run(async () => {
        if (data?.roomId !== this.roomId) throw new FriendlyRoomError('missing');
        await this.deliver(await this.rooms.bot(this.personId!, connectionId, data));
      })
    );
    socket.on('startFriendlyRoom', (data) =>
      this.run(async () => {
        if (data?.roomId !== this.roomId) throw new FriendlyRoomError('missing');
        await this.deliver(await this.rooms.start(data.roomId, this.personId!, connectionId));
      })
    );
    socket.on('leaveFriendlyRoom', (data) =>
      this.run(async () => {
        if (data?.roomId !== this.roomId) return;
        await this.rooms.leave(data.roomId, this.personId!, connectionId);
        this.roomId = undefined;
        clearInterval(this.heartbeat);
        this.heartbeat = undefined;
        await socket.emit('friendlyRoomLeft', undefined);
      })
    );
  }
  setPersonId(id: number) {
    this.personId = id;
  }
  private watchRoom() {
    if (this.heartbeat) return;
    this.heartbeat = setInterval(
      () =>
        this.run(async () => {
          if (this.roomId)
            await this.rooms.join(this.roomId, this.personId!, this.connectionId, async () => {
              throw new FriendlyRoomError('missing');
            });
        }),
      10_000
    );
    this.heartbeat.unref?.();
  }
  private run(action: () => Promise<void>) {
    if (!this.personId) return;
    this.serial = this.serial.then(action).catch(async (error: unknown) => {
      await this.socket.emit('friendlyRoomFailed', {
        reason: error instanceof FriendlyRoomError ? error.reason : 'unavailable',
      });
    });
  }
  private async deliver(room: StoredFriendlyRoom) {
    await this.socket.emit('friendlyRoom', publicFriendlyRoom(room));
    if (room.status === 'started' && room.matchId) {
      if ((await this.redis.get(playerInGame(this.personId!), null)) !== room.matchId)
        throw new FriendlyRoomError('missing');
      await this.joinGame(room.matchId);
      const info = await this.redis.get<LiveMatchInfo>(liveGameInfo(room.matchId));
      await this.socket.emit('matchReady', {
        matchId: room.matchId,
        players: info.players,
      });
      this.roomId = undefined;
      clearInterval(this.heartbeat);
      this.heartbeat = undefined;
      return;
    }
    if (room.status === 'starting') {
      await this.redis.lPush(friendlyLaunchQueue, room.id);
      await this.redis.publish(friendlyLaunchRequests, 1);
    }
  }
  async start() {
    const stopRooms = await this.redis.subscribe<string>(friendlyUpdates, (id) =>
      this.run(async () => {
        if (id !== this.roomId || !this.personId) return;
        const room = await this.rooms.get(id);
        if (room?.players.some((player) => player?.id === this.personId))
          await this.socket.emit('friendlyRoom', publicFriendlyRoom(room));
        else {
          this.roomId = undefined;
          clearInterval(this.heartbeat);
          this.heartbeat = undefined;
          await this.socket.emit('friendlyRoomLeft', undefined);
        }
      })
    );
    const stopGames = await this.redis.subscribe<LobbyEventsEgressType>(
      lobbyEventsEgress(),
      (event) =>
        this.run(async () => {
          if (
            event.type !== 'egress_lobbyMatchReady' ||
            !event.friendly ||
            !event.players.includes(this.personId!)
          )
            return;
          await this.joinGame(event.gameId);
          this.roomId = undefined;
          clearInterval(this.heartbeat);
          this.heartbeat = undefined;
          await this.socket.emit('matchReady', { matchId: event.gameId, players: event.players });
        })
    );
    return async () => {
      clearInterval(this.heartbeat);
      await stopRooms();
      await stopGames();
      await this.serial;
      if (this.roomId && this.personId)
        await this.rooms.leave(this.roomId, this.personId, this.connectionId, true).catch(() => {});
    };
  }
}
