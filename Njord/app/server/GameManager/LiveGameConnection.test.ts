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

import { defaultCosmetics } from '../../../../Common/cosmetics';
import { vi } from 'vitest';
import { LiveGameConnection } from './LiveGameConnection';
import { ConnectionMock } from '../Connection/ConnectionMock';
import { RedisClientMock } from '../../util/RedisClient';
import {
  gameData,
  liveGameInfo,
  liveGameIngress,
  liveGameEgress,
  playerInGame,
} from '../../util/redisSchema';

import { gameLaunchLease } from '../../util/liveGames';

async function savedMatch() {
  const redis = new RedisClientMock();
  const socket = new ConnectionMock();
  socket.onServerEvent(
    'latencyProbe',
    vi.fn(async () => {})
  );
  const ended = vi.fn();
  const ready = vi.fn();
  socket.onServerEvent('matchReady', ready);
  socket.onServerEvent('matchEnded', ended);
  await redis.set(playerInGame(1), 'saved-match');
  await redis.set(liveGameInfo('saved-match'), { human: 1, players: [1, -1, -2, -3], lobbyId: 0 });
  await redis.set(gameData('saved-match'), 'saved-state');
  const connection = new LiveGameConnection(socket, redis, 'socket-1');
  connection.setPersonId(1);
  await connection.resume();
  return { redis, socket, connection, ended, ready };
}

it('forwards draw-and-discard initialization and current-game winning changes', async () => {
  const { redis, socket, connection } = await savedMatch();
  const commands = vi.fn();
  const stop = await redis.subscribe(liveGameIngress('saved-match'), commands);
  try {
    await socket.triggerClientEvent('gameReady', [{ drawDiscard: true }]);
    await vi.waitFor(() =>
      expect(commands).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'connected',
          player: 1,
          initialDrawDiscard: true,
        })
      )
    );
    await socket.triggerClientEvent('syncGame', [
      { syncId: 'preference-recovery', drawDiscard: false },
    ]);
    await vi.waitFor(() =>
      expect(commands).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'connected',
          player: 1,
          initialDrawDiscard: false,
          syncId: 'preference-recovery',
        })
      )
    );
    await socket.triggerClientEvent('setAutomation', [{ key: 'win', enabled: true }]);
    await vi.waitFor(() =>
      expect(commands).toHaveBeenCalledWith({
        type: 'automation',
        player: 1,
        key: 'win',
        enabled: true,
      })
    );
  } finally {
    await connection.disconnect();
    await stop();
  }
});

it('accepts minimal request references, binds the actor and rejects malformed request IDs', async () => {
  const { redis, socket, connection } = await savedMatch();
  const commands = vi.fn();
  const stop = await redis.subscribe(liveGameIngress('saved-match'), commands);
  try {
    const discard = (reference: unknown) =>
      socket.triggerClientEvent('discardTile', [
        {
          player: 99,
          tile: 12,
          riichi: false,
          inResponseTo: reference,
        } as ClientSideClientToServerPayloads['discardTile'],
      ]);
    for (const inResponseTo of [null, 9, 'bad', false]) await discard(inResponseTo);
    for (const requestId of [undefined, '9', 1.5, NaN, Infinity]) await discard({ requestId });
    expect(commands).not.toHaveBeenCalled();
    await socket.triggerClientEvent('discardTile', [
      {
        player: 99,
        tile: 12,
        riichi: false,
        inResponseTo: { requestId: 9 },
      },
    ]);
    await vi.waitFor(() =>
      expect(commands).toHaveBeenCalledWith({
        type: 'reaction',
        player: 1,
        requestId: 9,
        receivedAt: expect.any(Number),
        reaction: { type: 'discardTile', player: 1, tile: 12, riichi: false },
      })
    );
  } finally {
    await connection.disconnect();
    await stop();
  }
});

it('binds sticker sends to the authenticated player and broadcasts another player’s sticker', async () => {
  const { redis, socket, connection } = await savedMatch();
  const commands = vi.fn();
  const received = vi.fn();
  const stop = await redis.subscribe(liveGameIngress('saved-match'), commands);
  socket.onServerEvent('playerSticker', received);
  try {
    const spoofed = { stickerId: 'female1.basic.smile', player: 99 };
    await socket.triggerClientEvent('sendSticker', [spoofed]);
    await vi.waitFor(() =>
      expect(commands).toHaveBeenCalledWith({
        type: 'sticker',
        player: 1,
        stickerId: 'female1.basic.smile',
      })
    );
    const sticker = { id: 'test-sticker', player: -1, stickerId: 'charbot.basic.smile' };
    await redis.publish(liveGameEgress('saved-match'), { type: 'sticker', sticker });
    expect(received).toHaveBeenCalledWith({ matchId: 'saved-match', sticker });
  } finally {
    await connection.disconnect();
    await stop();
  }
});

it('binds AI exit to the authenticated player and ignores stale match IDs', async () => {
  const { redis, socket, connection } = await savedMatch();
  const commands = vi.fn();
  const stop = await redis.subscribe(liveGameIngress('saved-match'), commands);
  try {
    await socket.triggerClientEvent('leaveAiMatch', [{ matchId: 'old-match' }]);
    expect(commands).not.toHaveBeenCalled();
    const spoofed = { matchId: 'saved-match', player: 99 };
    await socket.triggerClientEvent('leaveAiMatch', [spoofed]);
    await vi.waitFor(() =>
      expect(commands).toHaveBeenCalledExactlyOnceWith({ type: 'leaveAi', player: 1 })
    );
  } finally {
    await connection.disconnect();
    await stop();
  }
});

it('leaves a stranded match when readiness has no owner, preserving the saved game data', async () => {
  const { redis, socket, ended, connection } = await savedMatch();

  await socket.triggerClientEvent('gameReady', []);

  await vi.waitFor(() => expect(ended).toHaveBeenCalledWith({ matchId: 'saved-match' }));
  expect(await redis.get(playerInGame(1), '')).toBe('');
  expect(await redis.get(gameData('saved-match'))).toBe('saved-state');
  expect(await redis.get(liveGameInfo('saved-match'))).toEqual({
    human: 1,
    players: [1, -1, -2, -3],
    lobbyId: 0,
  });
  await connection.disconnect();
});

it('resumes a live match without clearing its player reservation', async () => {
  const { redis, socket, ended, ready, connection } = await savedMatch();
  const commands = vi.fn();
  const stop = await redis.subscribe(liveGameIngress('saved-match'), commands);

  await socket.triggerClientEvent('gameReady', []);

  await vi.waitFor(() =>
    expect(commands).toHaveBeenCalledWith({
      type: 'connected',
      player: 1,
      connectionId: 'socket-1',
      cosmetics: defaultCosmetics,
    })
  );
  expect(ready).toHaveBeenCalledWith({
    matchId: 'saved-match',
    players: [1, -1, -2, -3],
    withAi: true,
  });
  await socket.triggerClientEvent('readyToPlay', []);
  await vi.waitFor(() =>
    expect(commands).toHaveBeenCalledWith({
      type: 'ready',
      player: 1,
      connectionId: 'socket-1',
      cosmetics: defaultCosmetics,
    })
  );
  expect(ended).not.toHaveBeenCalled();
  await socket.triggerClientEvent('decisionPresented', [{ requestId: 9 }]);
  await vi.waitFor(() =>
    expect(commands).toHaveBeenCalledWith({
      type: 'presented',
      player: 1,
      requestId: 9,
      receivedAt: expect.any(Number),
    })
  );
  await socket.triggerClientEvent('syncGame', [{ syncId: 'recovery:42' }]);
  await vi.waitFor(() =>
    expect(commands).toHaveBeenCalledWith({
      type: 'connected',
      player: 1,
      connectionId: 'socket-1',
      cosmetics: defaultCosmetics,
      syncId: 'recovery:42',
    })
  );
  expect(await redis.get(playerInGame(1))).toBe('saved-match');
  await connection.disconnect();
  await stop();
});

it('keeps a newer match reservation when the old owner disappears', async () => {
  const { redis, socket, ended, connection } = await savedMatch();
  await redis.set(playerInGame(1), 'new-match');

  await socket.triggerClientEvent('gameReady', []);

  await vi.waitFor(() => expect(ended).toHaveBeenCalled());
  expect(await redis.get(playerInGame(1))).toBe('new-match');
  await connection.disconnect();
});

it('ends an expired match on reconnect without waiting for a snapshot', async () => {
  const { redis, ended, ready, connection } = await savedMatch();
  await connection.disconnect();
  ready.mockClear();
  await redis.remove(playerInGame(1));

  await connection.resume('saved-match');

  expect(ended).toHaveBeenCalledExactlyOnceWith({ matchId: 'saved-match' });
  expect(ready).not.toHaveBeenCalled();
  await connection.disconnect();
});

it('does not send a match-ended event when a fresh login has no match', async () => {
  const { redis, ended, ready, connection } = await savedMatch();
  await connection.disconnect();
  ready.mockClear();
  await redis.remove(playerInGame(1));

  await connection.resume();

  expect(ended).not.toHaveBeenCalled();
  expect(ready).not.toHaveBeenCalled();
  await connection.disconnect();
});

it('resumes the authoritative game when reconnecting with an older match ID', async () => {
  const { ended, ready, connection } = await savedMatch();
  await connection.disconnect();
  ready.mockClear();

  await connection.resume('expired-match');

  expect(ended).not.toHaveBeenCalled();
  expect(ready).toHaveBeenCalledExactlyOnceWith({
    matchId: 'saved-match',
    players: [1, -1, -2, -3],
    withAi: true,
  });
  await connection.disconnect();
});

it('prevents a returning replaced player from joining or resuming the bot-controlled seat', async () => {
  const redis = new RedisClientMock();
  const socket = new ConnectionMock();
  socket.onServerEvent('latencyProbe', async () => {});
  const ready = vi.fn();
  socket.onServerEvent('matchReady', ready);
  await redis.set(playerInGame(1), 'tournament-bot');
  await redis.set(liveGameInfo('tournament-bot'), {
    players: [1, 2, 3, 4],
    botPlayers: [1],
    lobbyId: 12,
    tournament: true,
  });
  const connection = new LiveGameConnection(socket, redis, 'returning-player');
  connection.setPersonId(1);
  try {
    await expect(connection.join('tournament-bot')).rejects.toThrow('another player');
    await connection.resume();
    expect(ready).not.toHaveBeenCalled();
  } finally {
    socket.triggerDisconnected('client namespace disconnect');
    await connection.disconnect();
  }
});

it('clears an orphan reservation on resume and explicitly ends the saved client table', async () => {
  const redis = new RedisClientMock();
  const socket = new ConnectionMock();
  socket.onServerEvent(
    'latencyProbe',
    vi.fn(async () => {})
  );
  const ended = vi.fn();
  const ready = vi.fn();
  socket.onServerEvent('matchEnded', ended);
  socket.onServerEvent('matchReady', ready);
  await redis.set(playerInGame(1), 'orphan');
  const connection = new LiveGameConnection(socket, redis, 'socket-orphan');
  connection.setPersonId(1);
  try {
    await connection.resume('orphan');
    expect(await redis.get(playerInGame(1), null)).toBeNull();
    expect(ended).toHaveBeenCalledWith({ matchId: 'orphan' });
    expect(ready).not.toHaveBeenCalled();
  } finally {
    await connection.disconnect();
  }
});

it('retains and retries readiness when authentication races a game owner that is still starting', async () => {
  vi.useFakeTimers();
  const { redis, socket, connection, ended } = await savedMatch();
  await redis.set(gameLaunchLease('saved-match'), 'launch-owner');
  const commands = vi.fn();
  let stop: (() => Promise<void>) | undefined;
  try {
    await socket.triggerClientEvent('gameReady', [{}]);
    await vi.advanceTimersByTimeAsync(200);
    expect(await redis.get(playerInGame(1))).toBe('saved-match');
    expect(ended).not.toHaveBeenCalled();
    stop = await redis.subscribe(liveGameIngress('saved-match'), commands);
    await redis.remove(gameLaunchLease('saved-match'));
    await vi.advanceTimersByTimeAsync(50);
    expect(commands).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'connected', player: 1 })
    );
    expect(commands.mock.calls.filter(([command]) => command.type === 'connected')).toHaveLength(1);
  } finally {
    await connection.disconnect();
    socket.triggerDisconnected('client namespace disconnect');
    await stop?.();
    vi.useRealTimers();
  }
});

it('resumes when metadata arrives after authentication without requiring a second login', async () => {
  vi.useFakeTimers();
  const redis = new RedisClientMock();
  const socket = new ConnectionMock();
  socket.onServerEvent(
    'latencyProbe',
    vi.fn(async () => {})
  );
  const ready = vi.fn();
  const ended = vi.fn();
  socket.onServerEvent('matchReady', ready);
  socket.onServerEvent('matchEnded', ended);
  await redis.set(playerInGame(1), 'starting');
  await redis.set(gameLaunchLease('starting'), 'launch');
  const connection = new LiveGameConnection(socket, redis, 'starting-socket');
  connection.setPersonId(1);
  try {
    await connection.resume();
    expect(ready).not.toHaveBeenCalled();
    expect(await redis.get(playerInGame(1))).toBe('starting');
    await redis.set(liveGameInfo('starting'), { human: 1, players: [1, -1, -2, -3], lobbyId: 0 });
    await vi.advanceTimersByTimeAsync(50);
    expect(ready).toHaveBeenCalledWith(expect.objectContaining({ matchId: 'starting' }));
    expect(ended).not.toHaveBeenCalled();
  } finally {
    await connection.disconnect();
    socket.triggerDisconnected('client namespace disconnect');
    vi.useRealTimers();
  }
});
