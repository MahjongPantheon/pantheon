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

import { vi } from 'vitest';
import { LobbyManager } from './LobbyManager';
import { ConnectionMock } from '../Connection/ConnectionMock';
import { IRedisClient, RedisClientMock } from '../../util/RedisClient';
import { matchmakingData, playerInLobby } from '../../util/redisSchema';
import { WorkerConnector } from '../WorkerConnector/WorkerConnector';
import { GameWorker } from '../../worker/GameWorker';
import { rulesets } from '../../rulesets/Rulesets';
import { factory } from '../../worker/GameManager/testFactory';
import { RulesetConfig } from 'tsclients/proto/atoms.pb';
import { eventRuleset } from '../../services/mimir/eventRuleset';

describe('LobbyManager', () => {
  it.each([0, 3])('should add player to lobby %s with its effective rules', async (lobby) => {
    const sockets = await getNewConnections();
    const redis = new RedisClientMock();
    const stopWorker = await createWorker(redis);
    const connector = new WorkerConnector(redis);
    const config = RulesetConfig.initialize({
      startPoints: 32000,
      goalPoints: 40000,
      tonpuusen: true,
      withAkadora: false,
      disableWaitPopups: true,
    });
    const events = { config: vi.fn().mockResolvedValue(config), record: vi.fn() };
    const lobbyManager = new LobbyManager(sockets[0], connector, redis, events);
    lobbyManager.setPersonId(1);
    const spy = vi.fn();
    sockets[0].onServerEvent('lobbyEntered', spy);
    const stop = await lobbyManager.handleLobbyEvents();
    expect(await countPlayersInLobby(redis, lobby)).toEqual(0);
    await sockets[0].triggerClientEvent('enterLobby', [{ lobby }]);
    // wait for promises to resolve
    await new Promise((res) => {
      setTimeout(res, 10);
    });
    expect(await countPlayersInLobby(redis, lobby)).toEqual(1);
    expect(spy).toHaveBeenCalledWith({
      lobby,
      usersOnline: 1,
      usersWaiting: 0,
      rules: lobby === 0 ? rulesets.get('Tenhou') : eventRuleset(config),
    });
    if (lobby === 0) expect(events.config).not.toHaveBeenCalled();
    else {
      expect(events.config).toHaveBeenLastCalledWith(lobby, [1], true);
      expect(spy.mock.calls[0][0].rules).toMatchObject({
        startPoints: 32000,
        goalPoints: 40000,
        tonpuusen: true,
        akadora: false,
        disableWaitPopups: true,
      });
    }
    await stop();
    await stopWorker();
  });

  it('reports failed event rule reads without substituting common-lobby rules', async () => {
    const [socket] = await getNewConnections();
    const redis = new RedisClientMock();
    const stopWorker = await createWorker(redis);
    const connector = new WorkerConnector(redis);
    const config = vi
      .fn()
      .mockResolvedValueOnce(RulesetConfig.initialize())
      .mockRejectedValue(new Error('Event rules unavailable'));
    const manager = new LobbyManager(socket, connector, redis, { config, record: vi.fn() });
    manager.setPersonId(1);
    const entered = vi.fn(),
      failed = vi.fn();
    socket.onServerEvent('lobbyEntered', entered);
    socket.onServerEvent('enterLobbyFailed', failed);
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const stop = await manager.handleLobbyEvents();
    try {
      await socket.triggerClientEvent('enterLobby', [{ lobby: 3 }]);
      await vi.waitFor(() => expect(failed).toHaveBeenCalledOnce());
      expect(entered).not.toHaveBeenCalled();
      expect(config).toHaveBeenLastCalledWith(3, [1], true);
    } finally {
      log.mockRestore();
      await stop();
      await stopWorker();
    }
  });

  it('should remove player from lobby', async () => {
    const connections = await getNewConnections();
    const redis = new RedisClientMock();
    const stopWorker = await createWorker(redis);
    const connector = new WorkerConnector(redis);
    const lobbyManager = new LobbyManager(connections[0], connector, redis);
    lobbyManager.setPersonId(1);
    const spy = vi.fn();
    const spy2 = vi.fn();
    connections[0].onServerEvent('lobbyEntered', spy);
    connections[0].onServerEvent('lobbyExited', spy2);
    const stop = await lobbyManager.handleLobbyEvents();
    await connections[0].triggerClientEvent('enterLobby', [{ lobby: 3 }]);
    // wait for promises to resolve
    await new Promise((res) => {
      setTimeout(res, 10);
    });
    expect(await countPlayersInLobby(redis, 3)).toEqual(1);
    await connections[0].triggerClientEvent('exitLobby', [{ lobby: 3 }]);
    // wait for promises to resolve
    await new Promise((res) => {
      setTimeout(res, 10);
    });
    expect(await countPlayersInLobby(redis, 3)).toEqual(0);
    expect(spy).toHaveBeenCalledWith({ lobby: 3, usersOnline: 1, usersWaiting: 0 });
    expect(spy2).toHaveBeenCalledWith({ lobby: 3 });
    await stop();
    await stopWorker();
  });

  it('should propagate lobby chat message to other players', async () => {
    const connections = await getNewConnections();
    const redis = new RedisClientMock();
    const stopWorker = await createWorker(redis);
    const connector = new WorkerConnector(redis);
    const lobbyManager1 = new LobbyManager(connections[0], connector, redis);
    const lobbyManager2 = new LobbyManager(connections[1], connector, redis);
    lobbyManager1.setPersonId(1);
    lobbyManager2.setPersonId(2);

    const stop1 = await lobbyManager1.handleLobbyEvents();
    const stop2 = await lobbyManager2.handleLobbyEvents();

    connections[0].onServerEvent('lobbyChatMessage', vi.fn());
    connections[0].onServerEvent('lobbyEntered', vi.fn());
    connections[1].onServerEvent('lobbyEntered', vi.fn());
    const connSpy = vi.fn();
    connections[1].onServerEvent('lobbyChatMessage', connSpy);

    await connections[0].triggerClientEvent('enterLobby', [{ lobby: 1234 }]);
    await connections[1].triggerClientEvent('enterLobby', [{ lobby: 1234 }]);
    // wait for promises to resolve
    await new Promise((res) => {
      setTimeout(res, 10);
    });

    const spy = vi.spyOn(connections[1], 'emit');
    await connections[0].triggerClientEvent('lobbyChatMessage', [
      { lobby: 1234, message: 'test message' },
    ]);
    // wait for promises to resolve
    await new Promise((res) => {
      setTimeout(res, 10);
    });

    expect(spy).toHaveBeenCalledWith('lobbyChatMessage', {
      lobby: 1234,
      from: 1,
      message: 'test message',
    });
    expect(connSpy).toHaveBeenCalledWith({
      lobby: 1234,
      from: 1,
      message: 'test message',
    });

    await stop1();
    await stop2();
    await stopWorker();
  });

  it('should make proper match', async () => {
    const connections = await getNewConnections();
    const redis = new RedisClientMock();
    const stopWorker = await createWorker(redis);
    const connector = new WorkerConnector(redis);
    const lobbyManager1 = new LobbyManager(connections[0], connector, redis);
    const lobbyManager2 = new LobbyManager(connections[1], connector, redis);
    const lobbyManager3 = new LobbyManager(connections[2], connector, redis);
    const lobbyManager4 = new LobbyManager(connections[3], connector, redis);
    lobbyManager1.setPersonId(1);
    lobbyManager2.setPersonId(2);
    lobbyManager3.setPersonId(3);
    lobbyManager4.setPersonId(4);

    let match = '';
    const onMatchmaking: (matchId: string) => void = (matchId) => {
      match = matchId;
    };
    lobbyManager2.onMatchReady(onMatchmaking);

    const stop = [
      await lobbyManager1.handleLobbyEvents(),
      await lobbyManager2.handleLobbyEvents(),
      await lobbyManager3.handleLobbyEvents(),
      await lobbyManager4.handleLobbyEvents(),
    ];

    connections[0].onServerEvent('lobbyEntered', vi.fn());
    connections[1].onServerEvent('lobbyEntered', vi.fn());
    connections[2].onServerEvent('lobbyEntered', vi.fn());
    connections[3].onServerEvent('lobbyEntered', vi.fn());

    connections[0].onServerEvent('matchReady', vi.fn());
    connections[1].onServerEvent('matchReady', vi.fn());
    connections[2].onServerEvent('matchReady', vi.fn());
    connections[3].onServerEvent('matchReady', vi.fn());

    await connections[0].triggerClientEvent('enterLobby', [{ lobby: 1234 }]);
    await connections[1].triggerClientEvent('enterLobby', [{ lobby: 1234 }]);
    await connections[2].triggerClientEvent('enterLobby', [{ lobby: 1234 }]);
    await connections[3].triggerClientEvent('enterLobby', [{ lobby: 1234 }]);

    // wait for promises to resolve
    await new Promise((res) => {
      setTimeout(res, 10);
    });

    expect(await countPlayersInLobby(redis, 1234)).toEqual(4);

    await connections[0].triggerClientEvent('requestMatchmaking', [{ lobby: 1234 }]);
    await connections[1].triggerClientEvent('requestMatchmaking', [{ lobby: 1234 }]);

    // wait for promises to resolve
    await new Promise((res) => {
      setTimeout(res, 10);
    });

    expect(await countPlayersInLobby(redis, 1234)).toEqual(4);
    expect(await countWaitingPlayersInLobby(redis, 1234)).toEqual(2);

    await connections[2].triggerClientEvent('requestMatchmaking', [{ lobby: 1234 }]);
    await connections[3].triggerClientEvent('requestMatchmaking', [{ lobby: 1234 }]);

    // wait for promises to resolve
    await new Promise((res) => {
      setTimeout(res, 10);
    });

    expect(await countPlayersInLobby(redis, 1234)).toEqual(4);
    expect(await countWaitingPlayersInLobby(redis, 1234)).toEqual(0);

    expect(await lobbyManager1.isPlayerInMatch()).toEqual(match);
    expect(await lobbyManager2.isPlayerInMatch()).toEqual(match);
    expect(await lobbyManager3.isPlayerInMatch()).toEqual(match);
    expect(await lobbyManager4.isPlayerInMatch()).toEqual(match);

    stop.forEach((cb) => cb());
    await stopWorker();
  });

  it('should not allow matchmaking request for a person not in lobby', async () => {
    const connections = await getNewConnections();
    const redis = new RedisClientMock();
    const connector = new WorkerConnector(redis);
    const lobbyManager = new LobbyManager(connections[0], connector, redis);
    lobbyManager.setPersonId(1);
    const spy = vi.fn();

    const stop = await lobbyManager.handleLobbyEvents();
    lobbyManager.onMatchReady(spy);
    await connections[0].triggerClientEvent('enterLobby', [{ lobby: 1234 }]);
    await connections[0].triggerClientEvent('requestMatchmaking', [{ lobby: 1234 }]);

    expect(spy).not.toHaveBeenCalled();
    await stop();
  });
});

async function countPlayersInLobby(client: IRedisClient, lobbyId: number) {
  return Object.values(await client.hGetAll<number>(playerInLobby()).catch(() => 0)).filter(
    (v) => v === lobbyId
  ).length;
}

async function countWaitingPlayersInLobby(client: IRedisClient, lobbyId: number) {
  return (await client.get<number[]>(matchmakingData(lobbyId))).length;
}

async function getNewConnections(): Promise<ConnectionMock[]> {
  const connections = [
    new ConnectionMock(),
    new ConnectionMock(),
    new ConnectionMock(),
    new ConnectionMock(),
  ];
  connections.forEach((conn) => conn.onServerEvent('matchmakingRequested', vi.fn()));
  connections.forEach((conn) =>
    conn.onServerEvent('clientAuthResult', async ({ success }) => {
      expect(success).toBe(true);
    })
  );

  return connections;
}

async function createWorker(redis: IRedisClient) {
  const worker = new GameWorker(redis, factory({}));
  const stop = [
    await worker.listenForEvents(),
    await worker.listenForLobbyEvents(),
    await worker.listenForStatusChanges(),
    await worker.listenForMatchmakingRequests(),
  ];
  return () => Promise.all(stop.map((cb) => cb()));
}
