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

import { RulesetConfig } from 'tsclients/proto/atoms.pb';
import { LobbyManager } from './LobbyManager';
import { ConnectionMock } from '../Connection/ConnectionMock';
import { WorkerConnector } from '../WorkerConnector/WorkerConnector';
import { RedisClientMock } from '../../util/RedisClient';
import { lobbyMutedPlayers, lobbyEventsEgress } from '../../util/redisSchema';
import { GameWorker } from '../../worker/GameWorker';
import { factory } from '../../worker/GameManager/testFactory';
import { sortLobbyPlayers } from '../../../../Common/lobbyModeration';

class Manager extends LobbyManager {
  enter(lobby = 99) {
    this._currentLobby = lobby;
  }
}
const names = [
  { id: 1, name: 'Zulu' },
  { id: 2, name: 'alpha' },
  { id: 3, name: 'Beta' },
];
async function setup(redis = new RedisClientMock(), personId = 1) {
  const socket = new ConnectionMock();
  socket.lobbyPlayers = [1, 2, 3];
  const events = { config: vi.fn().mockResolvedValue(RulesetConfig.initialize()), record: vi.fn() };
  const frey = {
    authorize: vi.fn(),
    canModerateEvent: vi.fn().mockImplementation(async (id) => id === 1),
    lobbyPlayerNames: vi.fn().mockResolvedValue(names),
  };
  const connector = new WorkerConnector(redis);
  const push = vi.spyOn(connector, 'pushLobbyAction').mockImplementation(() => {});
  const received = { players: vi.fn(), failed: vi.fn(), muted: vi.fn(), chatFailed: vi.fn() };
  socket.onServerEvent('lobbyOnlinePlayers', received.players);
  socket.onServerEvent('lobbyModerationFailed', received.failed);
  socket.onServerEvent('lobbyPlayerMuteChanged', received.muted);
  socket.onServerEvent('chatLobbyFailed', received.chatFailed);
  const manager = new Manager(socket, connector, redis, events, frey);
  manager.setPersonId(personId);
  manager.enter();
  const stop = await manager.handleLobbyEvents();
  return { redis, socket, manager, stop, frey, received, push };
}

it('lists online players by nickname alphabetically and includes lobby-specific mute states', async () => {
  const h = await setup();
  try {
    await h.redis.hSet(lobbyMutedPlayers(99), '2', true);
    await h.socket.triggerClientEvent('getLobbyOnlinePlayers', [{ lobby: 99 }]);
    expect(h.frey.canModerateEvent).toHaveBeenCalledWith(1, 99);
    expect(h.frey.lobbyPlayerNames).toHaveBeenCalledWith([1, 2, 3]);
    expect(h.received.players).toHaveBeenCalledWith({
      lobby: 99,
      players: [
        { id: 2, name: 'alpha', muted: true },
        { id: 3, name: 'Beta', muted: false },
        { id: 1, name: 'Zulu', muted: false },
      ],
    });
    expect(
      sortLobbyPlayers(
        [
          { id: 10, name: 'ALPHA', muted: false },
          { id: 9, name: 'alpha', muted: false },
        ],
        'en'
      ).map((p) => p.id)
    ).toEqual([9, 10]);
  } finally {
    await h.stop();
  }
});

it('rejects non-administrators, other lobbies, common lobby and invalid targets without trusting a supplied caller ID', async () => {
  const h = await setup(undefined, 2);
  try {
    await h.socket.triggerClientEvent('getLobbyOnlinePlayers', [
      { lobby: 99, personId: 1 } as { lobby: number },
    ]);
    expect(h.frey.canModerateEvent).toHaveBeenCalledWith(2, 99);
    expect(h.frey.lobbyPlayerNames).not.toHaveBeenCalled();
    await h.socket.triggerClientEvent('setLobbyChatMute', [
      { lobby: 99, personId: 3, muted: true },
    ]);
    for (const lobby of [0, 100, -1, 2 ** 32 + 99])
      await h.socket.triggerClientEvent('getLobbyOnlinePlayers', [{ lobby }]);
    expect(h.received.players).not.toHaveBeenCalled();
    expect(await h.redis.hExists(lobbyMutedPlayers(99), '3')).toBe(false);
    expect(h.received.failed).toHaveBeenCalledWith({
      lobby: 99,
      action: 'mute',
      reason: 'forbidden',
    });
  } finally {
    await h.stop();
  }
});

it('broadcasts mute changes to the target, persists them across reconnects and allows an administrator to unmute', async () => {
  const admin = await setup();
  const player = await setup(admin.redis, 2);
  try {
    await admin.socket.triggerClientEvent('setLobbyChatMute', [
      { lobby: 99, personId: 2, muted: true },
    ]);
    expect(player.received.muted).toHaveBeenCalledWith({ lobby: 99, personId: 2, muted: true });
    await player.socket.triggerClientEvent('lobbyChatMessage', [
      { lobby: 99, message: 'forged send' },
    ]);
    expect(player.push).not.toHaveBeenCalled();
    expect(player.received.chatFailed).toHaveBeenCalledWith({ lobby: 99, muted: true });
    const reconnected = await setup(admin.redis, 2);
    try {
      await reconnected.socket.triggerClientEvent('lobbyChatMessage', [
        { lobby: 99, message: 'after reconnect' },
      ]);
      expect(reconnected.push).not.toHaveBeenCalled();
      reconnected.manager.enter(100);
      await reconnected.socket.triggerClientEvent('lobbyChatMessage', [
        { lobby: 100, message: 'other lobby' },
      ]);
      expect(reconnected.push).toHaveBeenCalledWith(
        2,
        100,
        { type: 'chat', message: 'other lobby' },
        5,
        expect.any(Function)
      );
    } finally {
      await reconnected.stop();
    }
    await admin.socket.triggerClientEvent('setLobbyChatMute', [
      { lobby: 99, personId: 2, muted: false },
    ]);
    expect(await admin.redis.hExists(lobbyMutedPlayers(99), '2')).toBe(false);
    await player.socket.triggerClientEvent('lobbyChatMessage', [{ lobby: 99, message: 'allowed' }]);
    expect(player.push).toHaveBeenCalled();
    admin.frey.canModerateEvent.mockResolvedValue(false);
    await admin.socket.triggerClientEvent('setLobbyChatMute', [
      { lobby: 99, personId: 2, muted: true },
    ]);
    expect(await admin.redis.hExists(lobbyMutedPlayers(99), '2')).toBe(false);
    expect(admin.received.failed).toHaveBeenLastCalledWith({
      lobby: 99,
      action: 'mute',
      reason: 'forbidden',
    });
  } finally {
    await admin.stop();
    await player.stop();
  }
});

it('does not mute absent players, accept malformed values, or bypass failed permission/storage reads', async () => {
  const h = await setup();
  try {
    for (const data of [
      { lobby: 99, personId: 77, muted: true },
      { lobby: 99, personId: -1, muted: true },
      { lobby: 99, personId: 2, muted: 'true' },
    ])
      await h.socket.triggerClientEvent('setLobbyChatMute', [
        data as ClientSideClientToServerPayloads['setLobbyChatMute'],
      ]);
    expect(await h.redis.hGetAll(lobbyMutedPlayers(99))).toEqual({});
    h.frey.canModerateEvent.mockRejectedValue(new Error('Frey unavailable'));
    await h.socket.triggerClientEvent('getLobbyOnlinePlayers', [{ lobby: 99 }]);
    expect(h.received.players).not.toHaveBeenCalled();
    vi.spyOn(h.redis, 'hExists').mockRejectedValue(new Error('Redis unavailable'));
    await h.socket.triggerClientEvent('lobbyChatMessage', [
      { lobby: 99, message: 'must not escape' },
    ]);
    expect(h.push).not.toHaveBeenCalled();
    expect(h.received.chatFailed).toHaveBeenCalledWith(undefined);
  } finally {
    await h.stop();
  }
});

it('checks shared mutes again at worker broadcast, including messages queued before the mute', async () => {
  const redis = new RedisClientMock();
  const worker = new (class extends GameWorker {
    chat(lobby: number) {
      return this._processIngressLobbyEvents(2, lobby, { type: 'chat', message: 'queued' });
    }
  })(redis, factory({}));
  const publish = vi.spyOn(redis, 'publish');
  await redis.hSet(lobbyMutedPlayers(99), '2', true);
  await worker.chat(99);
  expect(publish).toHaveBeenCalledWith(lobbyEventsEgress(), {
    type: 'egress_lobbyChatRejected',
    lobbyId: 99,
    playerId: 2,
  });
  expect(
    publish.mock.calls.some(([, value]) => (value as { type: string }).type === 'egress_lobbyChat')
  ).toBe(false);
  await worker.chat(100);
  expect(publish).toHaveBeenLastCalledWith(lobbyEventsEgress(), {
    type: 'egress_lobbyChat',
    lobbyId: 100,
    from: 2,
    message: 'queued',
  });
  publish.mockClear();
  vi.spyOn(redis, 'hExists').mockRejectedValue(new Error('Redis unavailable'));
  await expect(worker.chat(99)).rejects.toThrow('Redis unavailable');
  expect(publish).not.toHaveBeenCalled();
});
