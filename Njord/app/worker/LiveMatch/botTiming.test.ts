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
import { BasicBotWorker } from '../../mocked_worker/BasicBotWorker';
import { RedisClientMock } from '../../util/RedisClient';
import { liveGameEgress, type LiveMatchUpdate } from '../../util/redisSchema';
import { makeScenario } from '../../tests/multiplayerScenarios';

let match: LiveMatch;
let updates: LiveMatchUpdate[];

beforeEach(() => {
  vi.useFakeTimers();
  updates = [];
});
afterEach(async () => {
  await match?.close();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const ready = () => match.receive({ type: 'ready', player: 1, connectionId: '1' });
async function start(pon = false) {
  const redis = new RedisClientMock();
  match = new LiveMatch(
    redis,
    'bot-timing',
    { players: pon ? [1, 2, 3, 4] : [2, 1, 3, 4], lobbyId: 0 },
    { bots: [new BasicBotWorker(2)], seed: 'bot-timing' }
  );
  if (pon) {
    const next = match.engine.nextRound.bind(match.engine);
    match.engine.nextRound = () => next(makeScenario('pon', match.engine.state));
  }
  await redis.subscribe<LiveMatchUpdate>(liveGameEgress(match.gameId), (update) => {
    updates.push(update);
  });
  await match.connect();
  for (const player of [1, 3, 4])
    await match.receive({ type: 'ready', player, connectionId: String(player) });
}

it.each([
  [0, 500],
  [0.5, 1250],
  [0.999999, 2000],
])('waits for the sampled bot response delay (%s → %i ms)', async (random, delay) => {
  vi.spyOn(Math, 'random').mockReturnValue(random);
  await start();
  expect(match.engine.state.roundState.hands[2]).toHaveLength(14);
  expect(match.engine.state.roundState.discards[2]).toBeUndefined();
  await vi.advanceTimersByTimeAsync(delay - 1);
  expect(match.engine.state.roundState.discards[2]).toBeUndefined();
  await vi.advanceTimersByTimeAsync(1);
  expect(match.engine.state.roundState.discards[2]).toHaveLength(1);
});

it('handles reconnects during a delayed call response and gives the subsequent draw its own delay', async () => {
  vi.spyOn(Math, 'random').mockReturnValue(0);
  await start(true);
  const request = updates.find(
    (update) =>
      update.type === 'action' && update.player === 1 && update.action.type === 'egress_tileTaken'
  );
  if (request?.type !== 'action' || request.action.type !== 'egress_tileTaken')
    throw new Error('Expected human draw');
  await match.receive({
    type: 'reaction',
    player: 1,
    requestId: request.action.requestId!,
    reaction: { type: 'discardTile', player: 1, tile: request.action.status.takenTile },
  });
  // Readiness must complete before any bot timer fires; waiting in the owner's
  // serial queue would block this reconnect and all other human input.
  await ready();
  expect(match.engine.state.roundState.hands[2]).toHaveLength(13);
  await vi.advanceTimersByTimeAsync(499);
  expect(match.engine.state.roundState.hands[2]).toHaveLength(13);
  await vi.advanceTimersByTimeAsync(1);
  expect(match.engine.state.roundState.hands[2]).toHaveLength(14);
  expect(match.engine.state.roundState.discards[2]).toBeUndefined();
  await vi.advanceTimersByTimeAsync(499);
  expect(match.engine.state.roundState.discards[2]).toBeUndefined();
  await vi.advanceTimersByTimeAsync(1);
  expect(match.engine.state.roundState.discards[2]).toHaveLength(1);
});

it('cancels pending bot replies when the match closes', async () => {
  await start();
  expect(vi.getTimerCount()).toBeGreaterThan(0);
  await match.close();
  expect(vi.getTimerCount()).toBe(0);
  const before = JSON.stringify(match.engine.state);
  const count = updates.length;
  await vi.advanceTimersByTimeAsync(5000);
  expect(JSON.stringify(match.engine.state)).toBe(before);
  expect(updates).toHaveLength(count);
});
