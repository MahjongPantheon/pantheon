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

import { LiveMatch } from './LiveMatch';
import { RedisClientMock } from '../../util/RedisClient';
import { liveGameEgress, type LiveMatchUpdate } from '../../util/redisSchema';
import type { BotWorker } from '../../players/BotWorker';

it('uses the configured response interval for a bot turn rather than the practice default', async () => {
  vi.useFakeTimers();
  const updates: Array<{ at: number; update: LiveMatchUpdate }> = [];
  const redis = new RedisClientMock();
  const workers = [-1001, -1002, -1003].map((id): BotWorker => ({
    playerId: id,
    responseDelayMs: { min: 2500, max: 2500 },
    connect() {},
    disconnect() {},
    react(action) {
      if (action.type === 'egress_tileTaken' && action.player === id)
        return { type: 'discardTile', player: id, tile: action.status.takenTile };
      return undefined;
    },
  }));
  const match = new LiveMatch(
    redis,
    'pool-delay',
    {
      lobbyId: 0,
      players: [-1001, 1, -1002, -1003],
      botPlayers: workers.map((bot) => bot.playerId),
    },
    { bots: workers, seed: 'pool-delay' }
  );
  await redis.subscribe<LiveMatchUpdate>(liveGameEgress(match.gameId), (update) => {
    updates.push({ at: Date.now(), update });
  });
  const discarded = () =>
    updates.filter(
      ({ update }) =>
        update.type === 'action' &&
        update.action.type === 'egress_tileDiscarded' &&
        update.action.player === -1001
    );
  try {
    await match.connect();
    await match.receive({ type: 'ready', player: 1, connectionId: 'human' });
    await vi.advanceTimersByTimeAsync(2499);
    expect(discarded()).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(1);
    expect(discarded()).toHaveLength(1);
  } finally {
    await match.close();
    vi.useRealTimers();
  }
});
