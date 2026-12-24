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

it('shares cosmetic IDs with every player, restores them on reconnect, and keeps game state untouched', async () => {
  const redis = new RedisClientMock();
  const match = new LiveMatch(redis, 'cosmetic-match', {
    players: [1, 2, 3, 4],
    lobbyId: 0,
    botPlayers: [4],
  });
  const updates: LiveMatchUpdate[] = [];
  await redis.subscribe<LiveMatchUpdate>(liveGameEgress(match.gameId), (update) =>
    updates.push(update)
  );
  await match.connect();
  const selected: PlayerCosmetics = {
    riichiStick: 'fish',
  };
  try {
    await match.receive({ type: 'cosmetics', player: 1, cosmetics: selected });
    expect(updates.filter((update) => update.type === 'cosmetics')).toHaveLength(0);
    await match.receive({ type: 'connected', player: 1, connectionId: 'one', cosmetics: selected });
    await match.receive({ type: 'connected', player: 2, connectionId: 'two' });
    const snapshot = [...updates]
      .reverse()
      .find((update) => update.type === 'snapshot' && update.player === 2);
    expect(snapshot?.type === 'snapshot' && snapshot.snapshot.cosmetics?.[1]).toEqual(selected);
    expect(snapshot?.type === 'snapshot' && snapshot.snapshot.botPlayers).toEqual([4]);
    const before = JSON.stringify(match.engine.state);
    const hostile = {
      ...selected,
      riichiStick: 'https://example.com/asset.gltf',
      player: 2,
      tileBack: 'sakura',
    } as unknown as PlayerCosmetics;
    await match.receive({ type: 'cosmetics', player: 1, cosmetics: hostile });
    expect(updates.at(-1)).toEqual({
      type: 'cosmetics',
      cosmetics: { 1: { ...selected, riichiStick: 'classic' } },
    });
    expect(JSON.stringify(match.engine.state)).toBe(before);
    await match.receive({ type: 'connected', player: 2, connectionId: 'two-returned' });
    const restored = [...updates]
      .reverse()
      .find((update) => update.type === 'snapshot' && update.player === 2);
    expect(restored?.type === 'snapshot' && restored.snapshot.cosmetics?.[1]).toEqual({
      ...selected,
      riichiStick: 'classic',
    });
  } finally {
    await match.close();
  }
});
