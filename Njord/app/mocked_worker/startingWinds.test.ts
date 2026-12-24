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
import { createBotMatch, type BotMatchInfo } from './basic_bot';
import { BotMatch } from './BotMatch';
import { RedisClientMock } from '../util/RedisClient';
import {
  aiGameInfo,
  gameData,
  lobbyEventsEgress,
  type LobbyEventsEgressType,
  type LobbyEventEgressMatchReady,
} from '../util/redisSchema';
import { startingSeats } from '../util/startingSeats';

vi.mock('../util/startingSeats', () => ({ startingSeats: vi.fn(() => [-2, 1, -3, -1]) }));

it('assigns the human a shuffled AI seat and restores the same winds for an existing reservation', async () => {
  const redis = new RedisClientMock();
  const ready: LobbyEventEgressMatchReady[] = [];
  await redis.subscribe<LobbyEventsEgressType>(lobbyEventsEgress(), (event) => {
    if (event.type === 'egress_lobbyMatchReady') ready.push(event);
  });
  let match: BotMatch | undefined;
  const connect = BotMatch.prototype.connect;
  vi.spyOn(BotMatch.prototype, 'connect').mockImplementation(async function (this: BotMatch) {
    match = this;
    await connect.call(this);
  });
  try {
    await createBotMatch(redis, 1, 0);
    expect(startingSeats).toHaveBeenCalledExactlyOnceWith([1, -1, -2, -3]);
    const seats = [-2, 1, -3, -1];
    expect(match!.engine.state.players).toEqual(seats);
    expect((await redis.get<BotMatchInfo>(aiGameInfo(match!.gameId))).players).toEqual(seats);
    await match!.receive({ type: 'ready', player: 1, connectionId: 'human' });
    expect(JSON.parse(await redis.get<string>(gameData(match!.gameId))).players).toEqual(seats);
    await createBotMatch(redis, 1, 0);
    expect(startingSeats).toHaveBeenCalledOnce();
    expect(ready.map((event) => event.players)).toEqual([seats, seats]);
  } finally {
    await match?.close();
    vi.restoreAllMocks();
  }
});
