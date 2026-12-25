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
import { Round } from 'tsclients/proto/atoms.pb';
import { makeNewState, serializeState } from './CurrentState';
import { rulesets } from '../rulesets/Rulesets';
import {
  connectionStatusIngress,
  connectionStatusQueue,
  gameData,
  gameEventsIngress,
  gameIngressQueue,
  ingressMatchmakingQueue,
  lobbyEventsEgress,
  lobbyEventsIngress,
  lobbyEventsQueue,
  matchmakingEventsIngress,
  mockedConnectionsQueue,
  mockedPlayers,
  playerInGame,
  playerInLobby,
  playerLobbyStatus,
} from '../util/redisSchema';
import { v4 } from 'uuid';
import { GameWorker } from './GameWorker';
import { RedisClientMock } from '../util/RedisClient';
import { factory } from './GameManager/testFactory';

const flushPromises = () => new Promise(setImmediate);

async function mockState() {
  const gameState = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
  const client = new RedisClientMock();
  await client.connect();
  const gameId = v4();
  await client.set(gameData(gameId), serializeState(gameState));
  return { gameId, gameState, client };
}

describe('Game Worker', () => {
  it('should get game data', async () => {
    const { gameId, gameState, client } = await mockState();
    const gw = new GameWorker(client, factory({}));
    expect(await gw._getGameData(gameId)).toEqual({ gameId, gameState });
  });

  it('should store game data', async () => {
    const { gameId, gameState, client } = await mockState();
    const gw = new GameWorker(client, factory({}));

    gameState.currentRound = 2;
    gameState.roundState.wall = [1, 2, 3, 4, 5, 6, 7, 8, 9];
    await gw._storeGameData(gameId, gameState);

    expect(await gw._getGameData(gameId)).toEqual({ gameId, gameState });
  });

  it('should listen for meldDeclared event', async () => {
    const { gameId, client } = await mockState();
    const onMeldDeclaredReactionReceived = vi.fn();
    const gw = new GameWorker(client, factory({ onMeldDeclaredReactionReceived }));
    const stop = await gw.listenForEvents();
    const event = {
      gameId,
      inResponseTo: {
        type: 'meldDeclared',
        moveIdx: 2,
        player: 3,
        meld: {
          type: 'chi',
          tileIds: [1, 2, 3],
          takenId: 3,
          takenFrom: 2,
        },
      },
      action: {
        type: 'discardTile',
        player: 3,
        tile: 23,
      },
    };
    await client.lPush(gameIngressQueue(), event);
    await client.publish(gameEventsIngress(), 1);
    const onDone = vi.fn(() => {
      expect(onMeldDeclaredReactionReceived).toHaveBeenCalledWith(event.action);
    });
    await stop();
    gw.onActionCompleted(onDone);
    await flushPromises();
    expect(onDone).toHaveBeenCalled();
  });

  it('should listen for egress_tileTaken event', async () => {
    const { gameId, client } = await mockState();
    const onTileTakenReactionReceived = vi.fn();
    const gw = new GameWorker(client, factory({ onTileTakenReactionReceived }));
    const stop = await gw.listenForEvents();
    const event: {
      gameId: string;
      inResponseTo: ActionEgressTileTaken;
      action: IngressReactionDiscardTile;
    } = {
      gameId,
      inResponseTo: {
        type: 'egress_tileTaken',
        player: 3,
        status: {
          firstTake: false,
          takenTile: 23,
          canRiichi: false,
          canTsumo: false,
          canAnkan: false,
          canShominkan: false,
          canAbort: false,
        },
      },
      action: {
        type: 'discardTile',
        player: 3,
        tile: 23,
      },
    };
    await client.lPush(gameIngressQueue(), event);
    await client.publish(gameEventsIngress(), 1);
    const onDone = vi.fn(() => {
      expect(onTileTakenReactionReceived).toHaveBeenCalledWith(
        event.inResponseTo.status,
        event.action
      );
    });
    await stop();
    gw.onActionCompleted(onDone);
    await flushPromises();
    expect(onDone).toHaveBeenCalled();
  });

  it('should listen for egress_endOfRoundConfirmation event', async () => {
    const { gameId, client } = await mockState();
    const onEndRoundConfirm = vi.fn();
    const gw = new GameWorker(client, factory({ onEndRoundConfirm }));
    const stop = await gw.listenForEvents();
    const events: Array<{
      gameId: string;
      inResponseTo: ActionEgressEndOfRoundConfirmation;
      action: IngressReactionConfirm;
    }> = [1, 2, 3, 4].map((i) => ({
      gameId,
      inResponseTo: {
        type: 'egress_endOfRoundConfirmation',
        status: {
          type: 'draw',
          tenpaiIds: [],
          roundIndex: 0,
          honbaCount: 0,
          riichi: [],
          points: [],
        },
        indicators: [1, 2],
        settlement: {
          scores: Object.fromEntries(
            [1, 2, 3, 4].map((id) => [id, { before: 25000, change: 0, after: 25000 }])
          ),
          riichiPool: { before: 0, after: 0 },
        },
      },
      action: {
        type: 'confirm',
        player: i,
      },
    }));

    // Wait for all players to confirm
    await client.lPush(gameIngressQueue(), events[0]);
    await client.publish(gameEventsIngress(), 1);
    await client.lPush(gameIngressQueue(), events[1]);
    await client.publish(gameEventsIngress(), 1);
    await client.lPush(gameIngressQueue(), events[2]);
    await client.publish(gameEventsIngress(), 1);
    await client.lPush(gameIngressQueue(), events[3]);
    await client.publish(gameEventsIngress(), 1);
    const onDone = vi.fn(() => {
      expect(onEndRoundConfirm).toHaveBeenCalled();
    });
    await stop();
    gw.onActionCompleted(onDone);
    await flushPromises();
    expect(onDone).toHaveBeenCalled();
  });

  it('should listen for egress_ankanDeclared event', async () => {
    const { gameId, client } = await mockState();
    const onAnkanDeclaredReactionReceived = vi.fn();
    const gw = new GameWorker(client, factory({ onAnkanDeclaredReactionReceived }));
    const stop = await gw.listenForEvents();
    const events: Array<{
      gameId: string;
      inResponseTo: ActionEgressAnkanDeclared;
      action: IngressReactionPass;
    }> = [2, 3, 4].map((i) => ({
      gameId,
      inResponseTo: {
        type: 'egress_ankanDeclared',
        status: {
          isFuriten: false,
          canRon: false,
          meld: { type: 'ankan', tileIds: [41, 42, 43, 44] },
          moveIdx: 1,
          player: 1,
        },
      },
      action: {
        type: 'pass',
        player: i,
      },
    }));

    // Wait for all players to pass except one who declared ankan
    await client.lPush(gameIngressQueue(), events[0]);
    await client.publish(gameEventsIngress(), 1);
    await client.lPush(gameIngressQueue(), events[1]);
    await client.publish(gameEventsIngress(), 1);
    await client.lPush(gameIngressQueue(), events[2]);
    await client.publish(gameEventsIngress(), 1);
    const onDone = vi.fn(() => {
      expect(onAnkanDeclaredReactionReceived).toHaveBeenCalledWith(expect.any(Object), {
        type: 'pass',
      });
    });
    await stop();
    gw.onActionCompleted(onDone);
    await flushPromises();
    expect(onDone).toHaveBeenCalled();
  });

  it('should listen for egress_shominkanDeclared event', async () => {
    const { gameId, client } = await mockState();
    const onShominkanDeclaredReactionReceived = vi.fn();
    const gw = new GameWorker(client, factory({ onShominkanDeclaredReactionReceived }));
    const stop = await gw.listenForEvents();
    const events: Array<{
      gameId: string;
      inResponseTo: ActionEgressShominkanDeclared;
      action: IngressReactionPass;
    }> = [2, 3, 4].map((i) => ({
      gameId,
      inResponseTo: {
        type: 'egress_shominkanDeclared',
        status: {
          isFuriten: false,
          canRon: false,
          meld: {
            type: 'shominkan',
            tileIds: [41, 42, 43, 44],
            takenId: 42,
            takenFrom: 2,
            upgradeTileId: 44,
          },
          moveIdx: 1,
          player: 1,
        },
      },
      action: {
        type: 'pass',
        player: i,
      },
    }));

    await client.lPush(gameIngressQueue(), events[0]);
    await client.publish(gameEventsIngress(), 1);
    await client.lPush(gameIngressQueue(), events[1]);
    await client.publish(gameEventsIngress(), 1);
    await client.lPush(gameIngressQueue(), events[2]);
    await client.publish(gameEventsIngress(), 1);
    const onDone = vi.fn(() => {
      expect(onShominkanDeclaredReactionReceived).toHaveBeenCalledWith(expect.any(Object), {
        type: 'pass',
      });
    });
    await stop();
    gw.onActionCompleted(onDone);
    await flushPromises();
    expect(onDone).toHaveBeenCalled();
  });

  it('should listen for egress_tileDiscarded event', async () => {
    const { gameId, client } = await mockState();
    const onTileDiscardedReactionReceived = vi.fn();
    const gw = new GameWorker(client, factory({ onTileDiscardedReactionReceived }));
    const stop = await gw.listenForEvents();
    const events: Array<{
      gameId: string;
      inResponseTo: ActionEgressTileDiscarded;
      action: IngressReactionPass;
    }> = [1, 2, 4].map((i) => ({
      gameId,
      inResponseTo: {
        type: 'egress_tileDiscarded',
        player: 3,
        status: {
          discardedTile: 31,
          isRiichi: false,
          isFuriten: false,
          canRon: false,
          canKan: false,
          canPon: false,
          canChi: false,
        },
      },
      action: {
        type: 'pass',
        player: i,
      },
    }));

    await client.lPush(gameIngressQueue(), events[0]);
    await client.publish(gameEventsIngress(), 1);
    await client.lPush(gameIngressQueue(), events[1]);
    await client.publish(gameEventsIngress(), 1);
    await client.lPush(gameIngressQueue(), events[2]);
    await client.publish(gameEventsIngress(), 1);
    const onDone = vi.fn(() => {
      expect(onTileDiscardedReactionReceived).toHaveBeenCalledWith(expect.any(Object), {
        type: 'pass',
      });
    });
    await stop();
    gw.onActionCompleted(onDone);
    await flushPromises();
    expect(onDone).toHaveBeenCalled();
  });

  it('should listen for player disconnected event in game mode', async () => {
    const { gameId, client } = await mockState();
    const gw = new GameWorker(client, factory({}));
    const stop = await gw.listenForStatusChanges();
    await client.set(playerInGame(1), gameId);
    let onDoneCalled = false;
    let onMessageCalled = false;

    const onMessage = vi.fn((val) => {
      onMessageCalled = true;
      expect(val).toEqual({ player: 1, type: 'disconnected' });
    });
    const onDone = vi.fn(() => {
      client.hGet(mockedPlayers(gameId), '1').then((v) => {
        onDoneCalled = true;
        expect(v).toEqual('1');
      });
    });
    gw.onActionCompleted(() => onDone());
    client.rPop(mockedConnectionsQueue(gameId)).then(onMessage);
    await client.lPush(connectionStatusQueue(), { playerId: 1, status: 'disconnected' });
    await client.publish(connectionStatusIngress(), 1);
    // workaround for awaiting several promise resolutions
    await new Promise((resolve) => {
      setTimeout(resolve, 10);
    });
    expect(onDoneCalled).toBeTruthy();
    expect(onMessageCalled).toBeTruthy();
    await stop();
  });

  it('should listen for player reconnected event in game mode', async () => {
    const { gameId, client } = await mockState();
    const playerReconnected = vi.fn();
    const gw = new GameWorker(client, factory({ playerReconnected }));
    const stop = await gw.listenForStatusChanges();
    await client.set(playerInGame(1), gameId);
    await client.hSet(mockedPlayers(gameId), '1', '1');
    let onDoneCalled = false;
    let onMessageCalled = false;

    const onMessage = vi.fn((element) => {
      onMessageCalled = true;
      expect(element).toEqual({ player: 1, type: 'reconnected' });
    });
    const onDone = vi.fn(() => {
      client.hGet(mockedPlayers(gameId), '1').catch((e) => {
        onDoneCalled = true;
        expect(e.message).toEqual('Key not found');
      });
    });
    gw.onActionCompleted(() => onDone());
    client.rPop(mockedConnectionsQueue(gameId)).then(onMessage);
    await client.lPush(connectionStatusQueue(), { playerId: 1, status: 'reconnected' });
    await client.publish(connectionStatusIngress(), 1);
    // workaround for awaiting several promise resolutions
    await new Promise((resolve) => {
      setTimeout(resolve, 10);
    });
    expect(playerReconnected).toHaveBeenCalled();
    expect(onDoneCalled).toBeTruthy();
    expect(onMessageCalled).toBeTruthy();
    await stop();
  });

  it('should listen for player disconnected event in lobby mode', async () => {
    const { client } = await mockState();
    await client.hSet(playerInLobby(), '6', '2');
    await client.hSet(playerLobbyStatus(6), '2', 'connected');
    const gw = new GameWorker(client, factory({}));
    const stop = await gw.listenForStatusChanges();
    let onDoneCalled = false;

    const onDone = vi.fn(() => {
      client.hGet(playerLobbyStatus(6), '2').then((status) => {
        onDoneCalled = true;
        expect(status).toEqual('disconnected');
      });
    });
    gw.onActionCompleted(() => onDone());
    await client.lPush(connectionStatusQueue(), { playerId: 6, status: 'disconnected' });
    await client.publish(connectionStatusIngress(), 1);
    // workaround for awaiting several promise resolutions
    await new Promise((resolve) => {
      setTimeout(resolve, 10);
    });
    expect(onDoneCalled).toBeTruthy();
    await stop();
  });

  it('should listen for player reconnected event in lobby mode', async () => {
    const { client } = await mockState();
    await client.hSet(playerLobbyStatus(6), '2', 'disconnected');
    const gw = new GameWorker(client, factory({}));
    const stop = await gw.listenForStatusChanges();
    let onDoneCalled = false;

    const onDone = vi.fn(() => {
      client.hGet(playerLobbyStatus(6), '2').then((status) => {
        onDoneCalled = true;
        expect(status).toEqual('connected');
      });
    });
    gw.onActionCompleted(() => onDone());
    await client.lPush(connectionStatusQueue(), { playerId: 6, status: 'reconnected' });
    await client.publish(connectionStatusIngress(), 1);
    // workaround for awaiting several promise resolutions
    await new Promise((resolve) => {
      setTimeout(resolve, 10);
    });
    expect(onDoneCalled).toBeTruthy();
    await stop();
  });

  it('should listen for matchmaking events and start new game', async () => {
    const { client } = await mockState();
    await client.hSet(playerLobbyStatus(6), '2', 'connected');
    await client.hSet(playerLobbyStatus(7), '2', 'connected');
    await client.hSet(playerLobbyStatus(8), '2', 'connected');
    await client.hSet(playerLobbyStatus(9), '2', 'connected');
    const gw = new GameWorker(client, factory({}));
    const stop = await gw.listenForMatchmakingRequests();
    let onDoneCalled = false;

    const onDone = vi.fn((gameId: string) => {
      client
        .get<string>(gameData(gameId))
        .then((status) => {
          onDoneCalled = true;
          expect(status).toBeTruthy();
        })
        .then(() => {
          Promise.allSettled(
            [6, 7, 8, 9].map((playerId) => client.hGet(playerLobbyStatus(playerId), '2'))
          ).then((status) => {
            expect(status.every((s) => s.status === 'rejected')).toEqual(true);
          });
        });
    });
    gw.onNewGameStarted((gameId: string) => onDone(gameId));
    await client.lPush(ingressMatchmakingQueue(), { playerId: 6, lobbyId: 2 });
    await client.publish(matchmakingEventsIngress(), 1);
    await new Promise((resolve) => {
      setTimeout(resolve, 10);
    });
    await client.lPush(ingressMatchmakingQueue(), { playerId: 7, lobbyId: 2 });
    await client.publish(matchmakingEventsIngress(), 1);
    await new Promise((resolve) => {
      setTimeout(resolve, 10);
    });
    await client.lPush(ingressMatchmakingQueue(), { playerId: 8, lobbyId: 2 });
    await client.publish(matchmakingEventsIngress(), 1);
    await new Promise((resolve) => {
      setTimeout(resolve, 10);
    });
    await client.lPush(ingressMatchmakingQueue(), { playerId: 9, lobbyId: 2 });
    await client.publish(matchmakingEventsIngress(), 1);
    await stop();
    // workaround for awaiting several promise resolutions
    await new Promise((resolve) => {
      setTimeout(resolve, 10);
    });
    expect(onDoneCalled).toBeTruthy();
  });

  it('should listen for lobby enter event', async () => {
    const { client } = await mockState();
    const gw = new GameWorker(client, factory({}));
    const stop = await gw.listenForLobbyEvents();
    let onDoneCalled = false;

    const onDone = vi.fn(() => {
      client
        .hGet(playerLobbyStatus(6), '2')
        .then((status) => {
          expect(status).toEqual('connected');
        })
        .then(() => {
          client.hGet(playerInLobby(), '6').then((lobby) => {
            onDoneCalled = true;
            expect(lobby).toEqual(2);
          });
        });
    });
    gw.onActionCompleted(() => onDone());
    await client.lPush(lobbyEventsQueue(), { playerId: 6, lobbyId: 2, action: { type: 'enter' } });
    await client.publish(lobbyEventsIngress(), 1);
    // workaround for awaiting several promise resolutions
    await new Promise((resolve) => {
      setTimeout(resolve, 10);
    });
    expect(onDoneCalled).toBeTruthy();
    await stop();
  });

  it('should listen for lobby exit event', async () => {
    const { client } = await mockState();
    await client.hSet(playerInLobby(), '6', '2');
    await client.hSet(playerLobbyStatus(6), '2', 'connected');
    const gw = new GameWorker(client, factory({}));
    const stop = await gw.listenForLobbyEvents();
    let onDoneCalled = false;

    const onDone = vi.fn(() => {
      Promise.allSettled([
        client.hGet(playerInLobby(), '6'),
        client.hGet(playerLobbyStatus(6), '2'),
      ]).then((status) => {
        onDoneCalled = true;
        expect(status.every((s) => s.status === 'rejected')).toEqual(true);
      });
    });
    gw.onActionCompleted(() => onDone());
    await client.lPush(lobbyEventsQueue(), { playerId: 6, lobbyId: 2, action: { type: 'exit' } });
    await client.publish(lobbyEventsIngress(), 1);
    // workaround for awaiting several promise resolutions
    await new Promise((resolve) => {
      setTimeout(resolve, 10);
    });
    expect(onDoneCalled).toBeTruthy();
    await stop();
  });

  it('should listen for lobby chat event', async () => {
    const { client } = await mockState();
    await client.hSet(playerInLobby(), '6', '2');
    await client.hSet(playerLobbyStatus(6), '2', 'connected');
    const gw = new GameWorker(client, factory({}));
    const stop = await gw.listenForLobbyEvents();
    let onDoneCalled = false;
    let onMessageReceived = false;

    const stopListen = await client.subscribe<{ from: number; message: string }>(
      lobbyEventsEgress(),
      (data) => {
        onMessageReceived = true;
        expect(data.from).toEqual(7);
        expect(data.message).toEqual('test message');
      }
    );

    const onDone = vi.fn(() => {
      onDoneCalled = true;
    });

    gw.onActionCompleted(() => onDone());
    await client.lPush(lobbyEventsQueue(), {
      playerId: 7,
      lobbyId: 2,
      action: { type: 'chat', message: 'test message' },
    });
    await client.publish(lobbyEventsIngress(), 1);
    // workaround for awaiting several promise resolutions
    await new Promise((resolve) => {
      setTimeout(resolve, 10);
    });
    expect(onDoneCalled).toBeTruthy();
    expect(onMessageReceived).toBeTruthy();
    await stopListen();
    await stop();
  });
});

it('does not dispatch a completed tournament table again when another table is retried', async () => {
  const redis = new RedisClientMock();
  const worker = new GameWorker(redis, factory({}));
  const start = vi.spyOn(worker as any, '_startNewGame').mockResolvedValue('finished-table');
  await redis.set('njord:tournament_completed:finished-table', true);
  await worker.startTournamentTable(12, {
    sessionId: 3,
    tableIndex: 1,
    matchId: 'finished-table',
    playerIds: [1, 2, 3, 4],
    botPlayerIds: [4],
  });
  expect(start).not.toHaveBeenCalled();
});

it('removes a failed engine start so the tournament dispatcher can retry it', async () => {
  const redis = new RedisClientMock();
  const worker = new GameWorker(redis, factory({}));
  const connect = vi
    .fn()
    .mockRejectedValueOnce(new Error('Engine start failed'))
    .mockResolvedValue(undefined);
  const close = vi.fn().mockResolvedValue(undefined);
  vi.spyOn(worker as any, '_createLiveMatch').mockReturnValue({
    engine: { state: makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!) },
    connect,
    close,
  });
  const table = {
    sessionId: 3,
    tableIndex: 1,
    matchId: 'retry-table',
    playerIds: [1, 2, 3, 4],
    botPlayerIds: [4],
  };
  await expect(worker.startTournamentTable(12, table)).rejects.toThrow('Engine start failed');
  expect(close).toHaveBeenCalledOnce();
  await worker.startTournamentTable(12, table);
  expect(connect).toHaveBeenCalledTimes(2);
});

it('queues a completed tournament game and prints its four named final scores once', async () => {
  const { EventSessions } = await import('../services/mimir/EventSessions');
  const { PantheonSessionPayload } = await import('tsclients/proto/mimir.pb');
  const redis = new RedisClientMock();
  const events = { config: vi.fn(), record: vi.fn(async () => ({})) };
  const sessions = new EventSessions(redis, events);
  const chat = vi.fn();
  await redis.subscribe(lobbyEventsEgress(), chat);
  const worker = new GameWorker(
    redis,
    factory({}),
    events,
    sessions,
    undefined,
    undefined,
    async (ids) => ids.map((id) => ({ id, name: 'Player ' + id }))
  );
  const match = (worker as any)._createLiveMatch('finished-tournament', {
    players: [1, 2, 3, 4],
    botPlayers: [4],
    tournament: true,
    tableIndex: 2,
    lobbyId: 12,
  });
  const data = PantheonSessionPayload.initialize({
    eventId: 12,
    matchId: 'finished-tournament',
    playerIds: [1, 2, 3, 4],
    rounds: [
      {
        outcome: Round.initialize(),
        scoresBefore: { 1: 25000, 2: 25000, 3: 25000, 4: 25000 },
        scoresAfter: { 1: 20000, 2: 30000, 3: 26000, 4: 24000 },
        riichiBefore: 0,
        riichiAfter: 0,
      },
    ],
  });
  try {
    await match.onCompleted(data);
    await match.onCompleted(data);
    await sessions.flush();
    expect(events.record).toHaveBeenCalledWith(data);
    expect(chat).toHaveBeenCalledExactlyOnceWith({
      type: 'egress_lobbyChat',
      from: 0,
      lobbyId: 12,
      title: 'Table #2 has finished game',
      message: 'Player 1 — 20,000\nPlayer 2 — 30,000\nPlayer 3 — 26,000\nPlayer 4 — 24,000',
    });
  } finally {
    await match.close();
  }
});

it('authorizes free lobby entry as a visit rather than game registration', async () => {
  const redis = new RedisClientMock();
  const config = vi.fn().mockResolvedValue({});
  const worker = new (class extends GameWorker {
    enter() {
      return this._processIngressLobbyEvents(100, 99, { type: 'enter' });
    }
  })(redis, factory({}), { config, record: vi.fn() });
  await worker.enter();
  expect(config).toHaveBeenCalledWith(99, [100], true);
  expect(await redis.hGet(playerInLobby(), '100')).toBe(99);
});
