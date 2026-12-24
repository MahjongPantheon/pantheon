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
import { RedisClientMock } from '../../util/RedisClient';
import { liveGameEgress, type LiveMatchUpdate } from '../../util/redisSchema';
import { LiveMatch } from './LiveMatch';

it('waits for all explicit confirmations without starting a decision clock, and resumes after starting', async () => {
  vi.useFakeTimers();
  const redis = new RedisClientMock();
  const match = new LiveMatch(redis, 'greeting', { players: [1, 2, 3, 4], lobbyId: 0 });
  const updates: LiveMatchUpdate[] = [];
  await redis.subscribe<LiveMatchUpdate>(liveGameEgress(match.gameId), (update) => {
    updates.push(update);
  });
  const snapshot = () => updates.filter((update) => update.type === 'snapshot').at(-1)!.snapshot;
  await match.connect();
  try {
    for (const player of [1, 2, 3, 4])
      await match.receive({ type: 'connected', player, connectionId: String(player) });
    await vi.advanceTimersByTimeAsync(10_000);
    expect(snapshot().greeting).toEqual({ readyPlayers: [] });
    expect(snapshot().timing!.clocks).toEqual({});
    expect(updates.some((update) => update.type === 'action')).toBe(false);
    for (const player of [1, 2, 3])
      await match.receive({ type: 'ready', player, connectionId: String(player) });
    await match.receive({
      type: 'connected',
      player: 4,
      connectionId: 'extra-tab',
      syncId: 'recovery:7',
    });
    expect(snapshot().syncId).toBe('recovery:7');
    expect(snapshot().greeting).toEqual({ readyPlayers: [1, 2, 3] });
    expect(snapshot().timing!.clocks).toEqual({});
    await match.receive({ type: 'ready', player: 4, connectionId: '4' });
    expect(snapshot().greeting).toBeUndefined();
    const clock = snapshot().timing!.clocks[1];
    expect(clock.turnMs).toBe(5000);
    expect(clock.startedAt).toBe(Date.now());
    await vi.advanceTimersByTimeAsync(1000);
    await match.receive({ type: 'connected', player: 1, connectionId: 'reload' });
    expect(snapshot().greeting).toBeUndefined();
    expect(snapshot().timing!.clocks[1]).toEqual(clock);
  } finally {
    await match.close();
    vi.useRealTimers();
  }
});

it('echoes recovery when the returning connection starts an already confirmed session', async () => {
  const redis = new RedisClientMock();
  const match = new LiveMatch(redis, 'returning-greeting', { players: [1, 2, 3, 4], lobbyId: 0 });
  const updates: LiveMatchUpdate[] = [];
  await redis.subscribe<LiveMatchUpdate>(liveGameEgress(match.gameId), (update) => {
    updates.push(update);
  });
  await match.connect();
  try {
    for (const player of [1, 2, 3])
      await match.receive({ type: 'ready', player, connectionId: String(player) });
    await match.receive({ type: 'disconnected', player: 1, connectionId: '1' });
    await match.receive({ type: 'ready', player: 4, connectionId: '4' });
    await match.receive({
      type: 'connected',
      player: 1,
      connectionId: 'returning',
      syncId: 'recovery:42',
    });
    const snapshot = updates.find(
      (update) => update.type === 'snapshot' && update.snapshot.syncId === 'recovery:42'
    );
    expect(snapshot).toMatchObject({
      type: 'snapshot',
      player: 1,
      snapshot: { syncId: 'recovery:42', greeting: undefined },
    });
    expect(updates.at(-1)).toMatchObject({
      type: 'action',
      player: 1,
      action: { type: 'egress_tileTaken' },
    });
  } finally {
    await match.close();
  }
});
