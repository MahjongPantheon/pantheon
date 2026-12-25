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
import { RulesetConfig } from 'tsclients/proto/atoms.pb';
import { PantheonTournamentState } from 'tsclients/proto/mimir.pb';
import { LobbyManager } from './LobbyManager';
import { ConnectionMock } from '../Connection/ConnectionMock';
import { RedisClientMock } from '../../util/RedisClient';
import { WorkerConnector } from '../WorkerConnector/WorkerConnector';

it('binds un-ready to the authenticated player and returns a running state without a matchmaking failure', async () => {
  const socket = new ConnectionMock();
  const redis = new RedisClientMock();
  const connector = new WorkerConnector(redis);
  const state = PantheonTournamentState.initialize({
    eventId: 99,
    isTournament: true,
    seatingId: 'seating',
    phase: 'waiting',
    readyPlayerIds: [],
    tables: [
      {
        sessionId: 1,
        tableIndex: 1,
        matchId: 'match',
        playerIds: [12, 13, 14, 15],
        botPlayerIds: [],
      },
    ],
  });
  const unready = vi.fn().mockResolvedValue(state);
  const manager = new (class extends LobbyManager {
    enter() {
      this._currentLobby = 99;
    }
  })(socket, connector, redis, {
    config: vi.fn().mockResolvedValue(RulesetConfig.initialize()),
    record: vi.fn(),
    tournamentUnready: unready,
  });
  manager.setPersonId(12);
  manager.enter();
  const update = vi.fn();
  const failed = vi.fn();
  socket.onServerEvent('tournamentLobby', update);
  socket.onServerEvent('matchmakingFailed', failed);
  const stop = await manager.handleLobbyEvents();
  try {
    await socket.triggerClientEvent('tournamentUnready', [{ lobby: 98, seatingId: 'seating' }]);
    expect(unready).not.toHaveBeenCalled();
    await socket.triggerClientEvent('tournamentUnready', [{ lobby: 99, seatingId: 'seating' }]);
    expect(unready).toHaveBeenCalledWith({ eventId: 99, playerId: 12, seatingId: 'seating' });
    expect(update).toHaveBeenLastCalledWith(
      expect.objectContaining({ phase: 'waiting', ready: false })
    );
    unready.mockResolvedValue({ ...state, phase: 'running', readyPlayerIds: [12] });
    await socket.triggerClientEvent('tournamentUnready', [{ lobby: 99, seatingId: 'seating' }]);
    expect(update).toHaveBeenLastCalledWith(
      expect.objectContaining({ phase: 'running', ready: true })
    );
    expect(failed).not.toHaveBeenCalled();
  } finally {
    await stop();
  }
});

it('checks event registration before entering or matchmaking and keeps AI practice in the common lobby', async () => {
  const socket = new ConnectionMock();
  const redis = new RedisClientMock();
  const connector = new WorkerConnector(redis);
  const config = vi
    .fn()
    .mockRejectedValueOnce(new Error('Not registered'))
    .mockResolvedValue(RulesetConfig.initialize());
  const manager = new LobbyManager(socket, connector, redis, { config, record: vi.fn() });
  manager.setPersonId(12);
  const failed = vi.fn();
  socket.onServerEvent('enterLobbyFailed', failed);
  socket.onServerEvent('matchmakingFailed', failed);
  const enter = vi.spyOn(connector, 'pushLobbyAction').mockResolvedValue();
  const join = vi.spyOn(connector, 'pushMatchmakingEvent').mockResolvedValue();
  const stop = await manager.handleLobbyEvents();
  try {
    await socket.triggerClientEvent('enterLobby', [{ lobby: 99 }]);
    expect(enter).not.toHaveBeenCalled();
    expect(failed).toHaveBeenCalledTimes(1);
    await socket.triggerClientEvent('enterLobby', [{ lobby: 99 }]);
    expect(config).toHaveBeenLastCalledWith(99, [12], true);
    expect(enter).toHaveBeenCalledTimes(1);
    await socket.triggerClientEvent('requestMatchmaking', [{ lobby: 99, withAi: true }]);
    expect(join).not.toHaveBeenCalled();
    await socket.triggerClientEvent('requestMatchmaking', [{ lobby: 0, withAi: true }]);
    expect(join).toHaveBeenCalledTimes(1);
  } finally {
    await stop();
  }
});
