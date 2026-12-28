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
import { LiveMatch } from './LiveMatch';
import { RedisClientMock } from '../../util/RedisClient';
import { liveGameEgress, type LiveMatchUpdate } from '../../util/redisSchema';
import { makeScenario, type Scenario } from '../../tests/multiplayerScenarios';

let match: LiveMatch;
let updates: LiveMatchUpdate[];
let requests: Map<number, EgressActionRequiringResponse & { requestId: number }>;
let snapshots: Map<number, ServerSideServerToClientPayloads['gameSnapshot']>;

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-11-22T09:00:00Z'));
  updates = [];
  requests = new Map();
  snapshots = new Map();
});
afterEach(async () => {
  await match?.close();
  vi.useRealTimers();
});
const ready = (player: number, connectionId = String(player)) =>
  match.receive({ type: 'ready', player, connectionId });
async function start(scenario?: Scenario) {
  const redis = new RedisClientMock();
  match = new LiveMatch(
    redis,
    'timed-session',
    { players: [1, 2, 3, 4], lobbyId: 1 },
    { seed: 'clocks-2026' }
  );
  if (scenario) {
    const next = match.engine.nextRound.bind(match.engine);
    let first = true;
    match.engine.nextRound = () => {
      const round = first ? makeScenario(scenario, match.engine.state) : undefined;
      first = false;
      next(round);
    };
  }
  await redis.subscribe<LiveMatchUpdate>(liveGameEgress(match.gameId), (update) => {
    updates.push(update);
    if (update.type === 'snapshot') snapshots.set(update.player!, update.snapshot);
    if (update.type === 'action' && update.action.requestId)
      requests.set(
        update.player!,
        update.action as EgressActionRequiringResponse & { requestId: number }
      );
  });
  await match.connect();
  for (const player of [1, 2, 3, 4]) await ready(player);
}
const timing = () => snapshots.get(1)!.timing!;
const react = (player: number, reaction: PlayerIngressReaction) =>
  match.receive({ type: 'reaction', player, requestId: requests.get(player)!.requestId, reaction });
async function discard(player: number) {
  const request = requests.get(player)!;
  if (request.type !== 'egress_tileTaken') throw new Error('Expected a draw');
  await react(player, { type: 'discardTile', player, tile: request.status.takenTile });
}

it('charges only time beyond five seconds and keeps the reserve for the next turn', async () => {
  await start();
  const clock = timing().clocks[1];
  expect(clock.expiresAt - clock.startedAt).toBe(50_000);
  await vi.advanceTimersByTimeAsync(7000);
  await discard(1);
  expect(timing().reserveMs[1]).toBe(18_000);
  expect(timing().clocks[1]).toBeUndefined();
  await vi.advanceTimersByTimeAsync(3000);
  await ready(1);
  expect(timing().reserveMs[1]).toBe(18_000);
  expect(timing().clocks[1]).toBeUndefined();
  for (let step = 0; step < 20 && !timing().clocks[1]; step++) {
    for (const [id, active] of Object.entries(timing().clocks)) {
      const player = Number(id);
      if (player === 1) continue;
      const request = requests.get(player)!;
      expect(request.requestId).toBe(active.requestId);
      if (request.type === 'egress_tileTaken') await discard(player);
      else await react(player, { type: 'pass', player });
    }
  }
  expect(timing().clocks[1]).toMatchObject({ turnMs: 5000, reserveMs: 18_000 });
});

it.each(['chi', 'pon'] as const)(
  'gives a fresh five-second discard decision after %s, preserving the spent reserve',
  async (type) => {
    await start(type);
    await vi.advanceTimersByTimeAsync(8000);
    expect(timing().clocks[2]).toBeUndefined();
    await discard(1);
    const offer = requests.get(2)!;
    if (offer.type !== 'egress_tileDiscarded') throw new Error('Expected call offer');
    const choices = type === 'chi' ? offer.status.canChi : offer.status.canPon;
    if (!Array.isArray(choices)) throw new Error('Expected call choices');
    expect(timing().clocks[2]).toMatchObject({ startedAt: Date.now(), reserveMs: 20_000 });
    await vi.advanceTimersByTimeAsync(7000);
    await react(2, {
      type: 'declareMeld',
      player: 2,
      meld: {
        type,
        tileIds: [...choices[0], offer.status.discardedTile],
        takenId: offer.status.discardedTile,
        takenFrom: 1,
      },
    });
    expect(requests.get(2)!.type).toBe('meldDeclared');
    const discardClock = timing().clocks[2];
    expect(discardClock.requestId).not.toBe(offer.requestId);
    expect(discardClock).toMatchObject({
      startedAt: Date.now(),
      turnMs: 5000,
      reserveMs: 18_000,
      expiresAt: Date.now() + 46_000,
    });
    await vi.advanceTimersByTimeAsync(4000);
    await react(2, {
      type: 'discardTile',
      player: 2,
      tile: Math.max(...match.engine.state.roundState.hands[2]),
    });
    expect(timing().reserveMs[2]).toBe(18_000);
    expect(timing().clocks[2]).toBeUndefined();
  }
);

it('forces the drawn rightmost tile after the reserve and grace run out, rejecting stale input', async () => {
  await start();
  const request = requests.get(1)!;
  if (request.type !== 'egress_tileTaken') throw new Error('Expected draw');
  await vi.advanceTimersByTimeAsync(50_000);
  expect(match.engine.state.roundState.discards[1] ?? []).toEqual([]);
  await vi.advanceTimersByTimeAsync(250);
  expect(match.engine.state.roundState.discards[1]).toEqual([request.status.takenTile]);
  expect(timing().reserveMs[1]).toBe(0);
  const before = JSON.stringify(match.engine.state);
  await match.receive({
    type: 'reaction',
    player: 1,
    requestId: request.requestId,
    reaction: { type: 'discardTile', player: 1, tile: request.status.takenTile },
  });
  expect(JSON.stringify(match.engine.state)).toBe(before);
});

it('accepts last-moment input inside a measured and capped latency allowance', async () => {
  await start();
  // Latency changes affect the next request, never extend the current one.
  await match.receive({ type: 'latency', player: 2, rttMs: 1000 });
  await discard(1);
  for (const id of Object.keys(timing().clocks).map(Number)) {
    const request = requests.get(id)!;
    if (request.type !== 'egress_tileTaken') await react(id, { type: 'pass', player: id });
  }
  expect(requests.get(2)!.type).toBe('egress_tileTaken');
  await vi.advanceTimersByTimeAsync(50_000 + 1400);
  expect(match.engine.state.roundState.discards[2] ?? []).toEqual([]);
  const tile = match.engine.state.roundState.hands[2][0];
  await react(2, { type: 'discardTile', player: 2, tile });
  expect(match.engine.state.roundState.discards[2]).toEqual([tile]);
});

it('keeps ticking offline and resumes the same deadline even when another player is absent', async () => {
  await start();
  const clock = timing().clocks[1];
  await match.receive({ type: 'disconnected', player: 1, connectionId: '1' });
  await match.receive({ type: 'disconnected', player: 2, connectionId: '2' });
  await vi.advanceTimersByTimeAsync(8000);
  await ready(1, 'replacement-socket');
  expect(timing().clocks[1]).toEqual(clock);
  await match.receive({ type: 'disconnected', player: 1, connectionId: 'replacement-socket' });
  await vi.advanceTimersByTimeAsync(50_000);
  expect(match.engine.state.roundState.discards[1]).toHaveLength(1);
  expect(updates.some((update) => update.type === 'ended')).toBe(false);
});

it('keeps a started four-human session running when every player disconnects', async () => {
  await start();
  for (const player of [1, 2, 3, 4])
    await match.receive({ type: 'disconnected', player, connectionId: String(player) });
  await vi.advanceTimersByTimeAsync(60_000);
  expect(match.engine.state.roundState.discards[1]).toHaveLength(1);
  expect(updates.some((update) => update.type === 'ended')).toBe(false);
});

it.each(['pon', 'chi', 'ron'] as const)(
  'passes an unanswered %s and starts the next draw without a meld',
  async (scenario) => {
    await start(scenario);
    await discard(1);
    expect(requests.get(2)!.type).toBe('egress_tileDiscarded');
    await vi.advanceTimersByTimeAsync(50_250);
    expect(match.engine.state.roundState.melds[2] ?? []).toEqual([]);
    expect(requests.get(2)!.type).toBe('egress_tileTaken');
    expect(timing().clocks[2]).toMatchObject({ turnMs: 5000, reserveMs: 0 });
  }
);

it('declines a tsumo offer by discarding when the draw decision expires', async () => {
  await start('tsumo');
  const request = requests.get(1)!;
  if (request.type !== 'egress_tileTaken') throw new Error('Expected draw');
  expect(request.status.canTsumo).toBe(true);
  await vi.advanceTimersByTimeAsync(50_250);
  expect(match.engine.state.roundState.discards[1]).toEqual([request.status.takenTile]);
  expect(snapshots.get(1)!.roundResult).toBeUndefined();
});

it('does not extend an existing deadline when latency increases during the request', async () => {
  await start();
  await match.receive({ type: 'latency', player: 1, rttMs: 10_000 });
  await vi.advanceTimersByTimeAsync(50_250);
  expect(match.engine.state.roundState.discards[1]).toHaveLength(1);
});

it('cleans up an undealt session whose participants never finish readiness', async () => {
  await start();
  await match.close();
  updates.length = 0;
  const redis = new RedisClientMock();
  match = new LiveMatch(redis, 'unready', { players: [1, 2, 3, 4], lobbyId: 1 });
  await redis.subscribe<LiveMatchUpdate>(liveGameEgress(match.gameId), (update) =>
    updates.push(update)
  );
  await match.connect();
  await ready(1);
  await vi.advanceTimersByTimeAsync(30_000);
  expect(updates.filter((update) => update.type === 'ended')).toHaveLength(1);
});

it('discards the rightmost sorted concealed tile after an accepted pon times out', async () => {
  await start('pon');
  await discard(1);
  const request = requests.get(2)!;
  if (request.type !== 'egress_tileDiscarded' || !Array.isArray(request.status.canPon))
    throw new Error('Expected pon offer');
  await react(2, {
    type: 'declareMeld',
    player: 2,
    meld: {
      type: 'pon',
      tileIds: [...request.status.canPon[0], request.status.discardedTile],
      takenId: request.status.discardedTile,
      takenFrom: 1,
    },
  });
  expect(requests.get(2)!.type).toBe('meldDeclared');
  const rightmost = Math.max(...match.engine.state.roundState.hands[2]);
  await vi.advanceTimersByTimeAsync(50_250);
  expect(match.engine.state.roundState.discards[2]).toEqual([rightmost]);
});

it.each([false, true])(
  'retains winning across a real round boundary only when keepWin is %s',
  async (keepWin) => {
    await start('tsumo');
    for (const [key, enabled] of [
      ['keepWin', keepWin],
      ['win', true],
      ['sortHand', false],
      ['passMelds', true],
      ['drawDiscard', true],
    ] as const)
      await match.receive({ type: 'automation', player: 1, key, enabled });
    await react(1, { type: 'declareTsumo', player: 1 });
    for (const player of [1, 2, 3, 4]) await react(player, { type: 'confirm', player });
    expect(snapshots.get(1)!.roundResult).toBeUndefined();
    expect(snapshots.get(1)!.automation).toEqual({
      sortHand: true,
      passMelds: false,
      drawDiscard: true,
      win: keepWin,
      keepWin,
    });
    expect(snapshots.get(2)!.automation).toMatchObject({ win: false, keepWin: false });
  }
);

it('waits for confirmations, then auto-continues at the full results-sequence watchdog and refills reserves', async () => {
  await start('tsumo');
  await vi.advanceTimersByTimeAsync(7000);
  await react(1, { type: 'declareTsumo', player: 1 });
  const result = requests.get(1)!;
  expect(result.type).toBe('egress_endOfRoundConfirmation');
  expect(timing().reserveMs[1]).toBe(18_000);
  await ready(1);
  expect(snapshots.get(1)!.roundResult?.confirmed).toBe(false);
  await react(1, { type: 'confirm', player: 1 });
  expect(snapshots.get(1)!.roundResult?.confirmed).toBe(true);
  const watchdog = timing().clocks[2].expiresAt - Date.now();
  await vi.advanceTimersByTimeAsync(watchdog - 1);
  expect(requests.get(2)!.type).toBe('egress_endOfRoundConfirmation');
  await vi.advanceTimersByTimeAsync(1);
  expect(snapshots.get(1)!.roundResult).toBeUndefined();
  expect(Object.values(timing().reserveMs)).toEqual([20_000, 20_000, 20_000, 20_000]);
});

it('charges thinking time after presentation and never extends the watchdog on duplicate acknowledgements', async () => {
  await start();
  const original = timing().clocks[1];
  await vi.advanceTimersByTimeAsync(4000);
  await match.receive({
    type: 'presented',
    player: 1,
    requestId: original.requestId,
    receivedAt: Date.now(),
  });
  expect(timing().clocks[1]).toMatchObject({
    presentedAt: Date.now(),
    expiresAt: original.expiresAt,
  });
  await vi.advanceTimersByTimeAsync(3000);
  await match.receive({
    type: 'presented',
    player: 1,
    requestId: original.requestId,
    receivedAt: Date.now(),
  });
  expect(timing().clocks[1].presentedAt).toBe(original.startedAt + 4000);
  await ready(1, 'another-tab');
  expect(timing().clocks[1].expiresAt).toBe(original.expiresAt);
  await vi.advanceTimersByTimeAsync(4000);
  await discard(1);
  expect(timing().reserveMs[1]).toBe(18_000);
});

it('keeps the next deal gated until the final player confirms or the presented sequence expires', async () => {
  await start('tsumo');
  await react(1, { type: 'declareTsumo', player: 1 });
  for (const player of [1, 2, 3, 4]) {
    await match.receive({
      type: 'presented',
      player,
      requestId: requests.get(player)!.requestId,
      receivedAt: Date.now(),
    });
  }
  const allowance = timing().clocks[1].turnMs;
  expect(allowance).toBeGreaterThan(11300);
  for (const player of [1, 2, 3]) await react(player, { type: 'confirm', player });
  await vi.advanceTimersByTimeAsync(allowance - 1);
  expect(snapshots.get(4)!.roundResult?.confirmed).toBe(false);
  expect(snapshots.get(1)!.roundResult?.confirmed).toBe(true);
  await vi.advanceTimersByTimeAsync(1);
  expect(snapshots.get(1)!.roundResult).toBeUndefined();
});

it('ignores stale presentation acknowledgements and keeps the fixed deadline', async () => {
  await start();
  const clock = timing().clocks[1];
  await match.receive({
    type: 'presented',
    player: 1,
    requestId: clock.requestId - 1,
    receivedAt: Date.now(),
  });
  await ready(1);
  expect(timing().clocks[1]).toEqual(clock);
  await vi.advanceTimersByTimeAsync(50_250);
  expect(match.engine.state.roundState.discards[1]).toHaveLength(1);
});

it('echoes an explicit recovery token only to its player and resends the current request', async () => {
  await start();
  const clock = timing().clocks[1];
  const requestId = requests.get(1)!.requestId;
  updates.length = 0;
  await match.receive({ type: 'connected', player: 1, connectionId: '1', syncId: 'recovery:42' });
  expect(updates).toHaveLength(2);
  expect(updates[0]).toMatchObject({
    type: 'snapshot',
    player: 1,
    snapshot: { syncId: 'recovery:42' },
  });
  expect(updates[1]).toMatchObject({ type: 'action', player: 1, action: { requestId } });
  expect(timing().clocks[1]).toEqual(clock);
});
