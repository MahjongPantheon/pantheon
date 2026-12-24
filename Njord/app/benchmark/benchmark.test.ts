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

import { createServer } from 'node:http';
import { setTimeout as delay } from 'node:timers/promises';
import { Server, type Socket } from 'socket.io';
import * as parser from '../util/socketParser';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BotClient } from './BotClient';
import { accountsFromJson, parseConfig } from './config';
import { Metrics } from './metrics';

type Snapshot = ServerSideServerToClientPayloads['gameSnapshot'];
const cleanups: Array<() => Promise<void> | void> = [];
afterEach(async () => {
  for (const cleanup of cleanups.reverse()) await cleanup();
  cleanups.length = 0;
});

function snapshot(requestId?: number): Snapshot {
  return {
    matchId: 'match',
    players: [1, 2, 3, 4],
    hand: [0, 4, 8, 36, 40, 44, 72, 76, 80, 108, 109, 110, 120, 124],
    handsLengths: {},
    discards: {},
    melds: {},
    riichi: {},
    scores: {},
    currentRound: 0,
    honbaCount: 0,
    riichiCount: 0,
    currentPlayer: 1,
    currentMoveIdx: 0,
    indicators: [],
    discardableTiles: [124],
    timing: {
      serverNow: Date.now(),
      turnMs: 5000,
      reserveMs: {},
      clocks:
        requestId === undefined
          ? {}
          : {
              1: {
                requestId,
                kind: 'decision',
                startedAt: Date.now(),
                turnMs: 5000,
                reserveMs: 20000,
                expiresAt: Date.now() + 25000,
              },
            },
    },
  };
}

function draw(requestId: number): { action: ActionEgressTileTaken & { requestId: number } } {
  return {
    action: {
      type: 'egress_tileTaken' as const,
      player: 1,
      requestId,
      status: {
        takenTile: 124,
        firstTake: false,
        canTsumo: false,
        canRiichi: false,
        canAnkan: false,
        canShominkan: false,
        canAbort: false,
      },
    },
  };
}

async function setup(thinkMs = 0, resume = false) {
  const http = createServer();
  const io = new Server<ServerSideClientToServerListeners, ClientSideServerToClientListeners>(
    http,
    {
      parser: parser.serverParser,
    }
  );
  await new Promise<void>((resolve) => {
    http.listen(0, '127.0.0.1', resolve);
  });
  const address = http.address();
  if (!address || typeof address === 'string') throw new Error('Missing test listener');
  const config = parseConfig([
    '--accounts',
    'unused.json',
    '--url',
    `http://127.0.0.1:${address.port}`,
    '--think-min-ms',
    String(thinkMs),
    '--think-max-ms',
    String(thinkMs),
  ]);
  const metrics = new Metrics();
  const fail = vi.fn();
  const bot = new BotClient({ personId: 1, authToken: 'test' }, config, metrics, () => true, fail);
  let peer:
    | Socket<ServerSideClientToServerListeners, ClientSideServerToClientListeners>
    | undefined;
  const discards: ClientSideClientToServerPayloads['discardTile'][] = [];
  const passes: unknown[] = [];
  const presented: number[] = [];
  let ready = false;
  io.on('connection', (socket) => {
    peer = socket;
    socket.on('clientAuth', (credentials) => {
      expect(credentials).toEqual({ personId: 1, authToken: 'test' });
      socket.emit('clientAuthResult', { success: true });
      if (resume) socket.emit('matchReady', { matchId: 'old-match', players: [1, 2, 3, 4] });
    });
    socket.on('enterLobby', () =>
      socket.emit('lobbyEntered', { lobby: 0, usersOnline: 4, usersWaiting: 0 })
    );
    socket.on('requestMatchmaking', () =>
      socket.emit('matchReady', { matchId: 'match', players: [1, 2, 3, 4] })
    );
    socket.on('readyToPlay', () => {
      ready = true;
    });
    socket.on('discardTile', (data) => {
      discards.push(data);
    });
    socket.on('pass', (data) => {
      passes.push(data);
    });
    socket.on('decisionPresented', ({ requestId }) => {
      presented.push(requestId);
    });
  });
  cleanups.push(
    () =>
      new Promise<void>((resolve) => {
        io.close(() => resolve());
      })
  );
  cleanups.push(() => bot.stop());
  bot.start();
  if (resume) await vi.waitFor(() => expect(fail).toHaveBeenCalled());
  else await vi.waitFor(() => expect(ready).toBe(true));
  return { bot, peer: peer!, metrics, fail, discards, passes, presented };
}

describe('benchmark configuration', () => {
  it('accepts independent remote Njord and Frey origins', () => {
    const config = parseConfig([
      '--accounts',
      'benchmark.local/accounts.json',
      '--url',
      'https://njord.example.net:8443',
      '--frey-url',
      'https://frey.example.net',
    ]);
    expect(config.url).toBe('https://njord.example.net:8443');
    expect(config.freyUrl).toBe('https://frey.example.net');
  });

  it('rejects incomplete tables, invalid delays and duplicate identities', () => {
    expect(() => parseConfig(['--bots', '5', '--accounts', 'a'])).toThrow('multiple of four');
    expect(() =>
      parseConfig(['--think-min-ms', '10', '--think-max-ms', '1', '--accounts', 'a'])
    ).toThrow('must not exceed');
    expect(() => parseConfig([])).toThrow('Choose --accounts');
    expect(() =>
      accountsFromJson(
        Array.from({ length: 4 }, () => ({ personId: 1, authToken: 'a' })),
        4
      )
    ).toThrow('distinct');
    expect(() => accountsFromJson([null], 1)).toThrow('distinct');
  });
});

describe('benchmark Socket.IO participant', () => {
  it('rejects a resumed session instead of including it in a new benchmark', async () => {
    const { bot, fail, metrics } = await setup(0, true);
    expect(fail).toHaveBeenCalledWith(expect.stringContaining('already has an active session'));
    expect(metrics.sessionsStarted).toBe(0);
    expect(bot.socket.connected).toBe(false);
  });

  it('waits for the matching snapshot, acknowledges once and respects legal physical discards', async () => {
    const { peer, discards, presented, metrics, fail } = await setup();
    peer.emit('tileTaken', draw(1));
    peer.emit('gameSnapshot', snapshot(2));
    await delay(30);
    expect(discards).toHaveLength(0);
    peer.emit('gameSnapshot', snapshot(1));
    peer.emit('gameSnapshot', snapshot(1));
    await vi.waitFor(() => expect(discards).toHaveLength(1));
    expect(discards[0].tile).toBe(124);
    expect(discards[0].inResponseTo).toMatchObject({ requestId: 1 });
    expect(presented).toEqual([1]);
    peer.emit('gameSnapshot', snapshot());
    await vi.waitFor(() => expect(metrics.decisionAdvanceMs.summary().count).toBe(1));
    expect(fail).not.toHaveBeenCalled();
  });

  it('cancels delayed responses when their clock disappears or the bot stops', async () => {
    const { peer, bot, discards, presented } = await setup(80);
    peer.emit('tileTaken', draw(1));
    peer.emit('gameSnapshot', snapshot(1));
    await vi.waitFor(() => expect(presented).toEqual([1]));
    peer.emit('gameSnapshot', snapshot());
    await delay(100);
    expect(discards).toHaveLength(0);
    peer.emit('tileTaken', draw(2));
    peer.emit('gameSnapshot', snapshot(2));
    await vi.waitFor(() => expect(presented).toEqual([1, 2]));
    bot.stop();
    await delay(100);
    expect(discards).toHaveLength(0);
  });

  it('passes a furiten ron offer and ignores unavailable reaction windows', async () => {
    const { peer, passes, discards } = await setup();
    const action: ActionEgressTileDiscarded & { requestId: number } = {
      type: 'egress_tileDiscarded',
      player: 2,
      requestId: 1,
      status: {
        discardedTile: 124,
        isRiichi: false,
        isFuriten: true,
        canRon: true,
        canKan: false,
        canChi: false,
        canPon: false,
      },
    };
    peer.emit('tileDiscarded', { action });
    peer.emit('gameSnapshot', { ...snapshot(1), isFuriten: true });
    await vi.waitFor(() => expect(passes).toHaveLength(1));
    peer.emit('tileTaken', draw(2));
    peer.emit('gameSnapshot', snapshot());
    await delay(30);
    expect(discards).toHaveLength(0);
  });

  it('reports authentication rejection', async () => {
    const { peer, fail } = await setup();
    peer.emit('clientAuthResult', { success: false });
    await vi.waitFor(() => expect(fail).toHaveBeenCalledWith('Authentication failed'));
  });
});

it('counts a shared session once across all four recipients', () => {
  const metrics = new Metrics();
  for (let i = 0; i < 4; i++) metrics.startSession('table');
  expect(metrics.sessionsStarted).toBe(1);
  expect(metrics.active.size).toBe(1);
  for (let i = 0; i < 4; i++) metrics.endSession('table', true);
  expect(metrics.sessionsCompleted).toBe(1);
  expect(metrics.active.size).toBe(0);
});
