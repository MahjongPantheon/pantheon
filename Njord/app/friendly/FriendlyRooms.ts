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

import { randomUUID } from 'node:crypto';
import {
  friendlyRoomPattern,
  type FriendlyRoom,
  type FriendlyRoomFailure,
  type FriendlyPlayer,
  type FriendlyBotChange,
} from '../../../Common/friendlyMatch';
import { practiceBotName } from '../../../Common/botPool';
import type { SpectatorPlayer } from '../../../Common/spectator';
import type { IRedisClient, RedisChange } from '../util/RedisClient';
import { matchmakingData, playerInGame, playerInLobby } from '../util/redisSchema';

import { gameLaunchLease, gameLaunchSeconds } from '../util/liveGames';

export const friendlyPlayer = (id: number) => `njord:friendly_player:${id}`;
export const friendlyRoomKey = (id: string) => `njord:friendly_room:${id}`;
export const friendlyUpdates = 'njord:friendly_updates';
export const friendlyLaunchQueue = 'njord:queue_ingress:friendly';
export const friendlyLaunchRequests = 'njord:channel_ingress:friendly';
export const friendlyLaunchLease = (id: string) => `njord:friendly_launch:${id}`;
const lifetime = 24 * 3600;
type Member = FriendlyPlayer & { connections: Record<string, number> };
export type StoredFriendlyRoom = Omit<FriendlyRoom, 'players'> & { players: Array<Member | null> };
export class FriendlyRoomError extends Error {
  constructor(public readonly reason: FriendlyRoomFailure['reason']) {
    super(reason);
  }
}
export function publicFriendlyRoom(room: StoredFriendlyRoom): FriendlyRoom {
  return {
    ...room,
    players: room.players.map((member) => {
      if (!member) return null;
      return {
        id: member.id,
        name: member.name,
        characterId: member.characterId,
        bondUnlocked: member.bondUnlocked,
        onlineRating: member.onlineRating,
        ready: member.ready,
        ...(member.bot ? { bot: true, botKey: member.botKey } : {}),
      };
    }),
  };
}

/** Optimistic transactions keep seats, membership and game reservations atomic across workers. */
export class FriendlyRooms {
  constructor(
    private readonly redis: IRedisClient,
    private readonly now = Date.now
  ) {}
  get(id: string) {
    return this.redis.get<StoredFriendlyRoom | null>(friendlyRoomKey(id), null);
  }

  async create(personId: number, connectionId: string, profile: () => Promise<SpectatorPlayer>) {
    const existing = await this.redis.get<string | null>(friendlyPlayer(personId), null);
    if (existing && (await this.get(existing)))
      return this.join(existing, personId, connectionId, profile);
    return this.change(randomUUID(), personId, connectionId, 'create', undefined, await profile());
  }
  async join(
    id: string,
    personId: number,
    connectionId: string,
    profile: () => Promise<SpectatorPlayer>,
    refreshProfile = false
  ) {
    if (!friendlyRoomPattern.test(id)) throw new FriendlyRoomError('missing');
    const room = await this.get(id);
    const known = room?.players.find((player) => player?.id === personId);
    const player =
      refreshProfile && room?.status === 'waiting' ? await profile() : (known ?? (await profile()));
    return this.change(
      id,
      personId,
      connectionId,
      'join',
      undefined,
      player,
      undefined,
      refreshProfile
    );
  }
  ready(id: string, personId: number, connectionId: string, ready: boolean) {
    return this.change(id, personId, connectionId, 'ready', ready);
  }
  start(id: string, personId: number, connectionId: string) {
    return this.change(id, personId, connectionId, 'start');
  }
  async bot(personId: number, connectionId: string, change: FriendlyBotChange) {
    if (
      !Number.isInteger(change.slot) ||
      change.slot < 0 ||
      change.slot > 3 ||
      typeof change.bot !== 'boolean'
    )
      throw new FriendlyRoomError('missing');
    return this.change(change.roomId, personId, connectionId, 'bot', undefined, undefined, change);
  }
  leave(id: string, personId: number, connectionId: string, disconnect = false) {
    return this.change(id, personId, connectionId, disconnect ? 'disconnect' : 'leave');
  }
  private async change(
    id: string,
    personId: number,
    connectionId: string,
    action: 'create' | 'join' | 'ready' | 'leave' | 'disconnect' | 'bot' | 'start',
    ready?: boolean,
    profile?: SpectatorPlayer,
    botChange?: FriendlyBotChange,
    refreshProfile = false
  ) {
    if (!friendlyRoomPattern.test(id)) throw new FriendlyRoomError('missing');
    for (let attempt = 0; attempt < 20; attempt++) {
      const before = await this.get(id);
      if (!before && action !== 'create') throw new FriendlyRoomError('missing');
      const room: StoredFriendlyRoom = before
        ? structuredClone(before)
        : {
            id,
            ownerId: personId,
            revision: 0,
            status: 'waiting',
            players: [null, null, null, null],
          };
      const changes: RedisChange[] = [];
      const indexes = new Map<number, string | null>();
      for (const member of room.players)
        if (member && !member.bot) {
          indexes.set(member.id, await this.redis.get(friendlyPlayer(member.id), null));
        }
      if (!indexes.has(personId))
        indexes.set(personId, await this.redis.get(friendlyPlayer(personId), null));
      if (room.status === 'waiting') {
        room.players = room.players.map((member) => {
          if (!member || member.bot) return member;
          member.connections = Object.fromEntries(
            Object.entries(member.connections).filter(([, at]) => at > this.now() - 30_000)
          );
          return Object.keys(member.connections).length ? member : null;
        });
      }
      const retainOwner = () => {
        if (!room.players.some((player) => player?.id === room.ownerId && !player.bot))
          room.ownerId = room.players.find((player) => player && !player.bot)?.id ?? personId;
      };
      // Also supplies ownership for waiting rooms created before this field existed.
      retainOwner();
      let member = room.players.find((player) => player?.id === personId);
      if (action === 'join' || action === 'create') {
        if (room.status !== 'waiting') {
          if (!member) throw new FriendlyRoomError('missing');
        } else {
          const current = indexes.get(personId)!;
          if (current && current !== id && (await this.get(current)))
            throw new FriendlyRoomError('busy');
          const game = await this.redis.get<string | null>(playerInGame(personId), null);
          if (game) throw new FriendlyRoomError('busy');
          changes.push({ key: playerInGame(personId), before: game, after: game });
          const lobby = await this.redis
            .hGet<number>(playerInLobby(), String(personId))
            .catch(() => undefined);
          if (lobby !== undefined) {
            const queue = await this.redis.get<number[] | null>(matchmakingData(lobby), null);
            if (queue?.includes(personId)) throw new FriendlyRoomError('busy');
            changes.push({ key: matchmakingData(lobby), before: queue, after: queue });
          }
          if (!member) {
            const slot = room.players.indexOf(null);
            if (slot < 0) throw new FriendlyRoomError('full');
            member = { ...profile!, id: personId, ready: false, connections: {} };
            room.players[slot] = member;
          } else if (profile && refreshProfile) {
            member.name = profile.name;
            member.characterId = profile.characterId;
            member.bondUnlocked = profile.bondUnlocked;
            member.onlineRating = profile.onlineRating;
          }
          member.connections[connectionId] = this.now();
        }
      } else if (action === 'bot') {
        if (
          !member ||
          member.bot ||
          member.id !== room.ownerId ||
          !member.connections[connectionId]
        )
          throw new FriendlyRoomError('missing');
        if (room.status !== 'waiting') return room;
        const { slot, bot, botKey } = botChange!;
        const occupant = room.players[slot];
        if (bot) {
          // A delayed Add may arrive after a human has taken this seat. Return the new state.
          if (!occupant) {
            const botId = [-1, -2, -3].find(
              (candidate) => !room.players.some((player) => player?.id === candidate)
            );
            if (botId === undefined) throw new FriendlyRoomError('full');
            room.players[slot] = {
              id: botId,
              name: practiceBotName(botId)!,
              characterId: 'charbot',
              bot: true,
              botKey: randomUUID(),
              ready: true,
              connections: {},
            };
          }
        } else if (occupant?.bot && botKey && occupant.botKey === botKey) {
          room.players[slot] = null;
        }
        member.connections[connectionId] = this.now();
      } else if (action === 'ready') {
        if (!member || !member.connections[connectionId]) throw new FriendlyRoomError('missing');
        if (room.status === 'waiting') {
          member.ready = ready === true;
          member.connections[connectionId] = this.now();
        }
      } else if (action === 'start') {
        if (
          !member ||
          member.bot ||
          member.id !== room.ownerId ||
          !member.connections[connectionId]
        )
          throw new FriendlyRoomError('missing');
        member.connections[connectionId] = this.now();
      } else if (member && room.status === 'waiting') {
        if (action === 'disconnect') delete member.connections[connectionId];
        if (action === 'leave' || !Object.keys(member.connections).length)
          room.players[room.players.indexOf(member)] = null;
      }
      if (!room.players.some((player) => player && !player.bot))
        room.players = [null, null, null, null];
      retainOwner();
      if (
        room.status === 'waiting' &&
        action === 'start' &&
        room.players.every((player) => player?.ready)
      ) {
        room.matchId = randomUUID();
        changes.push({
          key: gameLaunchLease(room.matchId),
          before: null,
          after: room.matchId,
          ttl: gameLaunchSeconds,
        });
        for (const player of room.players) {
          if (player!.bot) continue;
          const game = await this.redis.get<string | null>(playerInGame(player!.id), null);
          if (game) throw new FriendlyRoomError('busy');
          changes.push({ key: playerInGame(player!.id), before: null, after: room.matchId });
        }
        room.status = 'starting';
      }
      for (const [playerId, current] of indexes) {
        const present = room.players.some((player) => player?.id === playerId);
        const waiting = present && room.status !== 'started';
        if (current === id || (waiting && playerId === personId))
          changes.push({
            key: friendlyPlayer(playerId),
            before: current,
            after: waiting ? id : null,
            ttl: lifetime,
          });
      }
      room.revision++;
      changes.push({
        key: friendlyRoomKey(id),
        before,
        after: room.players.some(Boolean) ? room : null,
        ttl: lifetime,
      });
      if (!(await this.redis.compareAndSet(changes))) continue;
      await this.redis.publish(friendlyUpdates, id);
      return room;
    }
    throw new FriendlyRoomError('unavailable');
  }
  async finishStarting(id: string, matchId: string, success: boolean) {
    for (let attempt = 0; attempt < 20; attempt++) {
      const before = await this.get(id);
      if (!before || before.status !== 'starting' || before.matchId !== matchId) return;
      const room = structuredClone(before);
      room.revision++;
      room.status = success ? 'started' : 'waiting';
      if (!success) {
        delete room.matchId;
        for (const player of room.players) if (player) player.ready = player.bot === true;
      }
      const changes: RedisChange[] = [
        { key: friendlyRoomKey(id), before, after: room, ttl: lifetime },
      ];
      for (const player of room.players)
        if (player && !player.bot) {
          const key = success ? friendlyPlayer(player.id) : playerInGame(player.id);
          const current = await this.redis.get<string | null>(key, null);
          if (current === (success ? id : matchId))
            changes.push({ key, before: current, after: null });
        }
      if (await this.redis.compareAndSet(changes)) {
        await this.redis.publish(friendlyUpdates, id);
        return;
      }
    }
    throw new FriendlyRoomError('unavailable');
  }
}
