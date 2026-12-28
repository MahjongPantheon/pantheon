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
import { SpectatorReader } from '../services/spectator/SpectatorFeed';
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
  it('refreshes a selected character without losing the seat, owner, ready flag or other tabs', async () => {
    const { rooms, id } = await table();
    await rooms.ready(id, 1, 'socket-1', true);
    const changed = async () => ({
      ...(await profile(1)()),
      characterId: 'female2',
      bondUnlocked: true,
    });
    const room = await rooms.join(id, 1, 'second-tab', changed, true);
    expect(room.ownerId).toBe(1);
    expect(room.players[0]).toMatchObject({
      id: 1,
      characterId: 'female2',
      bondUnlocked: true,
      ready: true,
    });
    expect(Object.keys(room.players[0]!.connections)).toEqual(['socket-1', 'second-tab']);
    // Heartbeats keep the refreshed profile without loading it again.
    const heartbeat = await rooms.join(id, 1, 'socket-1', async () => {
      throw new Error('Heartbeat must not fetch profiles');
    });
    expect(heartbeat.players[0]!.characterId).toBe('female2');
    expect(heartbeat.players.slice(1).map((player) => player!.characterId)).toEqual([
      'female1',
      'female1',
      'female1',
    ]);
  });
  it('lets the room owner add ready Eidolons, deduplicates adds, and rejects stale removals and human replacements', async () => {
    const redis = new RedisClientMock(),
      rooms = new FriendlyRooms(redis);
    const room = await rooms.create(1, 'one', profile(1));
    const change = { roomId: room.id, slot: 1, bot: true };
    await expect(rooms.bot(2, 'outsider', change)).rejects.toMatchObject({ reason: 'missing' });
    expect((await rooms.bot(1, 'one', { ...change, slot: 0 })).players[0]!.id).toBe(1);
    await expect(rooms.bot(1, 'one', { ...change, slot: 4 })).rejects.toMatchObject({
      reason: 'missing',
    });
    const results = await Promise.all([rooms.bot(1, 'one', change), rooms.bot(1, 'one', change)]);
    const first = results.at(-1)!.players[1]!;
    expect(first).toMatchObject({
      id: -1,
      name: 'Eidolon 1',
      characterId: 'charbot',
      bot: true,
      ready: true,
    });
    expect(results[0].players[1]!.botKey).toBe(first.botKey);
    expect(await redis.get(friendlyPlayer(-1), null)).toBeNull();
    await rooms.bot(1, 'one', { ...change, bot: false, botKey: first.botKey });
    await rooms.join(room.id, 2, 'two', profile(2));
    expect(
      (await rooms.bot(1, 'one', { ...change, bot: false, botKey: first.botKey })).players[1]!.id
    ).toBe(2);
    expect((await rooms.get(room.id))!.players[1]!.id).toBe(2);
    await rooms.leave(room.id, 2, 'two');
    const replacement = await rooms.bot(1, 'one', change);
    expect(replacement.players[1]!.botKey).not.toBe(first.botKey);
    expect(
      (await rooms.bot(1, 'one', { ...change, bot: false, botKey: first.botKey })).players[1]!
        .botKey
    ).toBe(replacement.players[1]!.botKey);
    expect((await rooms.get(room.id))!.players[1]!.botKey).toBe(replacement.players[1]!.botKey);
  });
  it('rejects guest bot controls and starts, including when adding the final bot makes everyone ready', async () => {
    const redis = new RedisClientMock(),
      rooms = new FriendlyRooms(redis);
    const room = await rooms.create(1, 'owner', profile(1));
    await rooms.join(room.id, 2, 'guest', profile(2));
    await rooms.ready(room.id, 2, 'guest', true);
    expect((await rooms.start(room.id, 1, 'owner')).status).toBe('waiting');
    await rooms.ready(room.id, 1, 'owner', true);
    const change = { roomId: room.id, slot: 2, bot: true };
    await expect(rooms.bot(2, 'guest', change)).rejects.toMatchObject({ reason: 'missing' });
    await rooms.bot(1, 'owner', change);
    const full = await rooms.bot(1, 'owner', { ...change, slot: 3 });
    expect(full.players.every((player) => player?.ready)).toBe(true);
    expect(full.status).toBe('waiting');
    expect(await redis.get(playerInGame(1), null)).toBeNull();
    const removal = { ...change, bot: false, botKey: full.players[2]!.botKey };
    await expect(rooms.bot(2, 'guest', removal)).rejects.toMatchObject({ reason: 'missing' });
    await expect(rooms.start(room.id, 2, 'guest')).rejects.toMatchObject({ reason: 'missing' });
    await expect(rooms.start(room.id, 1, 'forged')).rejects.toMatchObject({ reason: 'missing' });
    expect((await rooms.start(room.id, 1, 'owner')).status).toBe('starting');
  });
  it('keeps bots ready on launch recovery and removes a room when its last human leaves', async () => {
    const redis = new RedisClientMock(),
      rooms = new FriendlyRooms(redis);
    const room = await rooms.create(1, 'one', profile(1));
    for (const slot of [1, 2, 3]) await rooms.bot(1, 'one', { roomId: room.id, slot, bot: true });
    expect((await rooms.get(room.id))!.status).toBe('waiting');
    await rooms.ready(room.id, 1, 'one', true);
    const started = await rooms.start(room.id, 1, 'one');
    expect(started.status).toBe('starting');
    for (const id of [-1, -2, -3]) expect(await redis.get(playerInGame(id), null)).toBeNull();
    await expect(
      rooms.bot(1, 'one', {
        roomId: room.id,
        slot: 1,
        bot: false,
        botKey: started.players[1]!.botKey,
      })
    ).resolves.toMatchObject({ status: 'starting', matchId: started.matchId });
    await rooms.finishStarting(room.id, started.matchId!, false);
    expect((await rooms.get(room.id))!.players.map((player) => player!.ready)).toEqual([
      false,
      true,
      true,
      true,
    ]);
    await rooms.leave(room.id, 1, 'one', true);
    expect(await rooms.get(room.id)).toBeNull();
  });
  it('starts independent friendly games with the same local Eidolon IDs and reserves only human accounts', async () => {
    const redis = new RedisClientMock(),
      rooms = new FriendlyRooms(redis);
    class Worker extends GameWorker {
      matches: LiveMatch[] = [];
      protected override _createLiveMatch(id: string, info: LiveMatchInfo) {
        const match = super._createLiveMatch(id, info);
        this.matches.push(match);
        return match;
      }
    }
    const worker = new Worker(redis, factory);
    try {
      for (const id of [1, 2]) {
        const room = await rooms.create(id, String(id), profile(id));
        for (const slot of [1, 2, 3])
          await rooms.bot(id, String(id), { roomId: room.id, slot, bot: true });
        await rooms.ready(room.id, id, String(id), true);
        await rooms.start(room.id, id, String(id));
        await worker.startFriendlyRoom(room.id);
        const info = await redis.get<LiveMatchInfo>(
          liveGameInfo((await rooms.get(room.id))!.matchId!)
        );
        expect(info.botPlayers).toEqual(expect.arrayContaining([-1, -2, -3]));
        expect(await redis.get(playerInGame(id))).toBe((await rooms.get(room.id))!.matchId);
      }
      expect(worker.matches).toHaveLength(2);
      for (const id of [-1, -2, -3]) expect(await redis.get(playerInGame(id), null)).toBeNull();
    } finally {
      for (const match of worker.matches) await match.close();
    }
  });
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
  it('waits for the owner to start and atomically reserves one game after everyone is ready', async () => {
    const { redis, rooms, id } = await table();
    await rooms.ready(id, 1, 'socket-1', true);
    expect((await rooms.ready(id, 1, 'socket-1', false)).players[0]?.ready).toBe(false);
    await expect(rooms.ready(id, 6, 'forged', true)).rejects.toMatchObject({ reason: 'missing' });
    for (const person of [1, 2, 3]) await rooms.ready(id, person, `socket-${person}`, true);
    expect((await rooms.get(id))?.status).toBe('waiting');
    await rooms.ready(id, 4, 'socket-4', true);
    expect((await rooms.get(id))?.status).toBe('waiting');
    await Promise.all([rooms.start(id, 1, 'socket-1'), rooms.start(id, 1, 'socket-1')]);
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
    const remainingTab = await rooms.leave(id, 1, 'socket-1', true);
    expect(remainingTab.players[0]?.ready).toBe(true);
    expect(remainingTab.ownerId).toBe(1);
    const transferred = await rooms.leave(id, 1, 'second-tab', true);
    expect(transferred.players[0]).toBeNull();
    expect(transferred.ownerId).toBe(2);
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
    expect(recovered.ownerId).toBe(2);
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
    await rooms.start(id, 1, 'socket-1');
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
    const workers = [0, 1].map(
      () =>
        new FriendlyWorker(
          redis,
          factory,
          undefined,
          undefined,
          undefined,
          undefined,
          async (ids) => ids.map((person) => ({ id: person, name: 'Player ' + person }))
        )
    );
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
      const ongoing = await new SpectatorReader(redis).lobby(0);
      expect(ongoing.playingTables).toBe(1);
      expect(ongoing.games).toContainEqual(
        expect.objectContaining({ matchId: state.matchId, friendly: true })
      );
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
    await rooms.start(id, 1, 'socket-1');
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
