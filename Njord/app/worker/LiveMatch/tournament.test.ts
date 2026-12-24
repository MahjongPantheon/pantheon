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
import { BasicBotWorker } from '../../mocked_worker/BasicBotWorker';
import { tournamentGraceMs } from '../../../../Common/pantheonTournament';

it('starts tournament games without another greeting, times disconnection after the last tab, and keeps automatic play after reconnect', async () => {
  vi.useFakeTimers();
  const redis = new RedisClientMock();
  const disconnected = vi.fn(async () => {});
  const bots = [2, 3, 4].map((id) => new BasicBotWorker(id));
  const match = new LiveMatch(
    redis,
    'tournament-disconnect',
    { players: [1, 2, 3, 4], botPlayers: [2, 3, 4], lobbyId: 12, tournament: true },
    { bots, onDisconnected: disconnected, seed: 'tournament' }
  );
  const updates: LiveMatchUpdate[] = [];
  await redis.subscribe<LiveMatchUpdate>(liveGameEgress(match.gameId), (message) =>
    updates.push(message)
  );
  try {
    await match.connect();
    await match.receive({ type: 'connected', player: 1, connectionId: 'one' });
    await match.receive({ type: 'connected', player: 1, connectionId: 'two' });
    expect(updates.some((u) => u.type === 'snapshot' && u.snapshot.greeting)).toBe(false);
    await match.receive({ type: 'disconnected', player: 1, connectionId: 'one' });
    await vi.advanceTimersByTimeAsync(tournamentGraceMs);
    expect(disconnected).not.toHaveBeenCalled();
    await match.receive({ type: 'disconnected', player: 1, connectionId: 'two' });
    await vi.advanceTimersByTimeAsync(tournamentGraceMs - 1);
    expect(disconnected).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(disconnected).toHaveBeenCalledExactlyOnceWith(1);
    await match.receive({ type: 'connected', player: 1, connectionId: 'returning' });
    const snapshot = updates.filter((u) => u.type === 'snapshot').at(-1);
    expect(snapshot).toMatchObject({ snapshot: { automaticPlay: true } });
    const request = updates
      .filter((u) => u.type === 'action' && u.player === 1 && u.action.requestId)
      .at(-1);
    const accept = vi.spyOn(match as any, 'accept');
    if (request?.type === 'action')
      await match.receive({
        type: 'reaction',
        player: 1,
        requestId: request.action.requestId!,
        reaction: { type: 'pass', player: 1 },
      });
    expect(accept).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(5000);
    expect(disconnected).toHaveBeenCalledTimes(1);
  } finally {
    await match.close();
    vi.useRealTimers();
    vi.restoreAllMocks();
  }
});
