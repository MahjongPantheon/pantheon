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

import { describe, it, expect } from 'vitest';
import {
  FriendlyRooms,
  friendlyPlayer,
  publicFriendlyRoom,
  friendlyLaunchLease,
} from './FriendlyRooms';
import { RedisClientMock } from '../util/RedisClient';
import {
  playerInGame,
  playerInLobby,
  matchmakingData,
  liveGameInfo,
  type LiveMatchInfo,
} from '../util/redisSchema';
import { GameWorker } from '../worker/GameWorker';
import { factory } from '../worker/GameManager/factory';
import type { LiveMatch } from '../worker/LiveMatch/LiveMatch';
import { createBotMatch } from '../mocked_worker/basic_bot';

const profile = (id: number) => async () => ({
  id,
  name: `Player ${id}`,
  characterId: 'female1',
  bondUnlocked: false,
});
async function table(redis = new RedisClientMock()) {
  const rooms = new FriendlyRooms(redis);
  const room = await rooms.create(1, 'socket-1', profile(1));
  for (const id of [2, 3, 4]) await rooms.join(room.id, id, `socket-${id}`, profile(id));
  return { redis, rooms, id: room.id };
}

describe('friendly rooms', () => {
  it('prevents practice games from stealing a seat in a waiting friendly room', async () => {
    const { redis } = await table();
    await expect(createBotMatch(redis, 1, 0)).rejects.toThrow('friendly room');
    expect(await redis.get(playerInGame(1), null)).toBeNull();
  });
  it('reserves exactly four seats during concurrent joins and deduplicates create retries', async () => {
    const redis = new RedisClientMock(),
      rooms = new FriendlyRooms(redis);
    const room = await rooms.create(1, 'socket-1', profile(1));
    expect((await rooms.create(1, 'socket-1', profile(1))).id).toBe(room.id);
    const joined = await Promise.allSettled(
      [2, 3, 4, 5, 6].map((id) => rooms.join(room.id, id, `socket-${id}`, profile(id)))
    );
    expect(joined.filter((result) => result.status === 'fulfilled')).toHaveLength(3);
    const current = (await rooms.get(room.id))!;
    expect(new Set(current.players.map((member) => member!.id)).size).toBe(4);
    expect(publicFriendlyRoom(current).players.every((member) => !('connections' in member!))).toBe(
      true
    );
  });
  it('toggles ready, rejects outsiders, and atomically reserves one game after the fourth ready', async () => {
    const { redis, rooms, id } = await table();
    await rooms.ready(id, 1, 'socket-1', true);
    expect((await rooms.ready(id, 1, 'socket-1', false)).players[0]?.ready).toBe(false);
    await expect(rooms.ready(id, 6, 'forged', true)).rejects.toMatchObject({ reason: 'missing' });
    for (const person of [1, 2, 3]) await rooms.ready(id, person, `socket-${person}`, true);
    expect((await rooms.get(id))?.status).toBe('waiting');
    await Promise.all([rooms.ready(id, 4, 'socket-4', true), rooms.ready(id, 4, 'socket-4', true)]);
    const started = (await rooms.get(id))!;
    expect(started.status).toBe('starting');
    for (const person of [1, 2, 3, 4])
      expect(await redis.get(playerInGame(person))).toBe(started.matchId);
    await expect(rooms.join(id, 7, 'socket-7', profile(7))).rejects.toMatchObject({
      reason: 'missing',
    });
  });
  it('keeps a second tab in the same seat and releases the seat only after its last connection leaves', async () => {
    const { rooms, id } = await table();
    await rooms.join(id, 1, 'second-tab', profile(1));
    await rooms.ready(id, 1, 'socket-1', true);
    expect((await rooms.leave(id, 1, 'socket-1', true)).players[0]?.ready).toBe(true);
    expect((await rooms.leave(id, 1, 'second-tab', true)).players[0]).toBeNull();
    expect((await rooms.join(id, 5, 'socket-5', profile(5))).players[0]?.id).toBe(5);
  });
  it('expires crashed sockets and refuses active games and matchmaking queues', async () => {
    const redis = new RedisClientMock();
    let now = 100_000;
    const rooms = new FriendlyRooms(redis, () => now);
    const room = await rooms.create(1, 'crashed', profile(1));
    now += 31_000;
    const recovered = await rooms.join(room.id, 2, 'new', profile(2));
    expect(recovered.players.filter(Boolean).map((player) => player!.id)).toEqual([2]);
    expect(await redis.get(friendlyPlayer(1), null)).toBeNull();
    await redis.set(playerInGame(3), 'active-game');
    await expect(rooms.join(room.id, 3, 'third', profile(3))).rejects.toMatchObject({
      reason: 'busy',
    });
    await redis.hSet(playerInLobby(), '4', 0);
    await redis.set(matchmakingData(0), [4]);
    await expect(rooms.join(room.id, 4, 'fourth', profile(4))).rejects.toMatchObject({
      reason: 'busy',
    });
  });
  it('launches one shuffled human match across competing consumers', async () => {
    const { redis, rooms, id } = await table();
    for (const person of [1, 2, 3, 4]) await rooms.ready(id, person, `socket-${person}`, true);
    class FriendlyWorker extends GameWorker {
      matches: LiveMatch[] = [];
      protected override _assignStartingSeats(players: number[]) {
        return [players[2], players[0], players[3], players[1]];
      }
      protected override _createLiveMatch(gameId: string, info: LiveMatchInfo) {
        const match = super._createLiveMatch(gameId, info);
        this.matches.push(match);
        return match;
      }
    }
    const workers = [new FriendlyWorker(redis, factory), new FriendlyWorker(redis, factory)];
    try {
      await Promise.all(workers.map((worker) => worker.startFriendlyRoom(id)));
      const state = (await rooms.get(id))!;
      expect(state.status).toBe('started');
      expect(await redis.get(liveGameInfo(state.matchId!))).toMatchObject({
        friendly: true,
        players: [3, 1, 4, 2],
        lobbyId: 0,
      });
      expect(workers.flatMap((worker) => worker.matches)).toHaveLength(1);
      for (const person of [1, 2, 3, 4])
        expect(await redis.get(friendlyPlayer(person), null)).toBeNull();
      await rooms.join(id, 1, 'reconnected-after-start', profile(1));
      expect(await redis.get(friendlyPlayer(1), null)).toBeNull();
    } finally {
      for (const worker of workers) for (const match of worker.matches) await match.close();
    }
  });
  it('does not overwrite a successor after a launch lease expires during profile preparation', async () => {
    const { redis, rooms, id } = await table();
    for (const person of [1, 2, 3, 4]) await rooms.ready(id, person, `socket-${person}`, true);
    const matchId = (await rooms.get(id))!.matchId!;
    let release!: () => void;
    let entered!: () => void;
    const preparing = new Promise<void>((resolve) => {
      entered = resolve;
    });
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    const profiles = async () => {
      entered();
      await held;
      return [];
    };
    class Worker extends GameWorker {
      matches: LiveMatch[] = [];
      protected override _createLiveMatch(gameId: string, info: LiveMatchInfo) {
        const match = super._createLiveMatch(gameId, info);
        this.matches.push(match);
        return match;
      }
    }
    const slow = new Worker(redis, factory, undefined, undefined, undefined, undefined, profiles);
    const successor = new Worker(redis, factory);
    const launch = slow.startFriendlyRoom(id);
    try {
      await preparing;
      await redis.remove(friendlyLaunchLease(matchId));
      await successor.startFriendlyRoom(id);
      const saved = await redis.get(liveGameInfo(matchId));
      release();
      await expect(launch).rejects.toThrow('reservation changed');
      expect(await redis.get(liveGameInfo(matchId))).toEqual(saved);
      expect((await rooms.get(id))!.status).toBe('started');
    } finally {
      release();
      await launch.catch(() => {});
      for (const match of successor.matches) await match.close();
    }
  });
});
