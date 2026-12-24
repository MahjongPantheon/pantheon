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

import { GameWorker } from './GameWorker';
import { RedisClientMock } from '../util/RedisClient';
import { factory } from './GameManager/factory';
import { parseBotPool } from '../players/botPool';
import { matchmakingLock, playerInLobby } from '../util/redisSchema';

const config = parseBotPool({
  enabled: true,
  bots: [1, 2, 3].map((index) => ({
    id: -1000 - index,
    name: 'Pool ' + index,
    characterId: 'female1',
    rank: 'NOVICE',
  })),
});

class Worker extends GameWorker {
  readonly started: number[][] = [];
  protected override _assignStartingSeats(players: number[]) {
    return players;
  }
  protected override async _startNewGame(_lobby: number, players: number[]) {
    this.started.push(players);
    return 'human-match';
  }
  enqueue(id: number) {
    return this._matchmakingHandler(id, 0, 'add');
  }
}

it('retains a real request through lock contention and matches all four people before any bots', async () => {
  vi.useFakeTimers();
  vi.setSystemTime(0);
  vi.spyOn(Math, 'random').mockReturnValue(0);
  const redis = new RedisClientMock();
  const worker = new Worker(
    redis,
    factory,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    config
  );
  const stop = await worker.listenForMatchmakingRequests();
  try {
    for (const id of [1, 2, 3, 4]) await redis.hSet(playerInLobby(), String(id), 0);
    for (const id of [1, 2, 3]) await worker.enqueue(id);
    await vi.advanceTimersByTimeAsync(29990);
    await redis.incr(matchmakingLock(0));
    const fourth = worker.enqueue(4);
    await vi.advanceTimersByTimeAsync(9);
    await redis.decr(matchmakingLock(0));
    await vi.advanceTimersByTimeAsync(1);
    expect(worker.started).toEqual([]);
    await vi.advanceTimersByTimeAsync(15);
    await fourth;
    expect(worker.started).toEqual([[1, 2, 3, 4]]);
  } finally {
    await stop();
    vi.restoreAllMocks();
    vi.useRealTimers();
  }
});
