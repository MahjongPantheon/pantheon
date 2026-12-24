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
import { GameWorker } from './GameWorker';
import { factory } from './GameManager/factory';
import { RedisClientMock } from '../util/RedisClient';
import { startingSeats } from '../util/startingSeats';
import {
  gameData,
  liveGameInfo,
  liveGameEgress,
  lobbyEventsEgress,
  type LiveMatchUpdate,
  type LobbyEventsEgressType,
  type LobbyEventEgressMatchReady,
} from '../util/redisSchema';
import type { LiveMatch, LiveMatchInfo } from './LiveMatch/LiveMatch';
import type { Ruleset } from '../rulesets/Ruleset';

class Worker extends GameWorker {
  readonly matches: LiveMatch[] = [];
  readonly shuffle = vi.fn((players: number[]) => startingSeats(players, () => 0));
  protected override _assignStartingSeats(players: number[]) {
    return this.shuffle(players);
  }
  protected override _createLiveMatch(id: string, info: LiveMatchInfo, ruleset?: Ruleset) {
    const match = super._createLiveMatch(id, info, ruleset);
    this.matches.push(match);
    return match;
  }
  enqueue(player: number) {
    return this._matchmakingHandler(player, 0, 'add');
  }
}

it('publishes and persists shuffled winds once before greeting and keeps them on reconnect', async () => {
  const redis = new RedisClientMock();
  const worker = new Worker(redis, factory);
  const ready: LobbyEventEgressMatchReady[] = [];
  await redis.subscribe<LobbyEventsEgressType>(lobbyEventsEgress(), (event) => {
    if (event.type === 'egress_lobbyMatchReady') ready.push(event);
  });
  try {
    for (const id of [1, 2, 3, 4]) await worker.enqueue(id);
    expect(worker.shuffle).toHaveBeenCalledExactlyOnceWith([1, 2, 3, 4]);
    const match = worker.matches[0];
    const seats = [2, 3, 4, 1];
    expect(ready[0].players).toEqual(seats);
    expect((await redis.get<LiveMatchInfo>(liveGameInfo(match.gameId))).players).toEqual(seats);
    expect(JSON.parse(await redis.get<string>(gameData(match.gameId))).players).toEqual(seats);
    expect(match.engine.state.players).toEqual(seats);
    const snapshots: Array<ServerSideServerToClientPayloads['gameSnapshot']> = [];
    await redis.subscribe<LiveMatchUpdate>(liveGameEgress(match.gameId), (event) => {
      if (event.type === 'snapshot') snapshots.push(event.snapshot);
    });
    for (const id of [1, 2, 3, 4])
      await match.receive({ type: 'connected', player: id, connectionId: String(id) });
    await match.receive({ type: 'connected', player: 1, connectionId: 'reconnect' });
    expect(
      snapshots.every(
        (snapshot) =>
          snapshot.greeting && JSON.stringify(snapshot.players) === JSON.stringify(seats)
      )
    ).toBe(true);
    expect(snapshots.length).toBeGreaterThan(0);
    expect(worker.shuffle).toHaveBeenCalledOnce();
  } finally {
    await Promise.all(worker.matches.map((match) => match.close()));
  }
});

it('retains the tournament coordinator’s assigned starting winds', async () => {
  const redis = new RedisClientMock();
  const worker = new Worker(redis, factory);
  const seats = [4, 3, 2, 1];
  try {
    await worker.startTournamentTable(12, {
      sessionId: 7,
      tableIndex: 1,
      matchId: 'assigned-winds',
      playerIds: seats,
      botPlayerIds: [],
    });
    expect(worker.shuffle).not.toHaveBeenCalled();
    expect(worker.matches[0].engine.state.players).toEqual(seats);
    expect((await redis.get<LiveMatchInfo>(liveGameInfo('assigned-winds'))).players).toEqual(seats);
  } finally {
    await Promise.all(worker.matches.map((match) => match.close()));
  }
});
