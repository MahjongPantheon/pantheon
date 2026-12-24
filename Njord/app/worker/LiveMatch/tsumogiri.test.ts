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

import { RedisClientMock } from '../../util/RedisClient';
import { liveGameEgress, type LiveMatchUpdate } from '../../util/redisSchema';
import { SpectatorFeed, SpectatorReader } from '../../services/spectator/SpectatorFeed';
import { LiveMatch } from './LiveMatch';

it.each([true, false])(
  'releases physical tsumogiri history to watch snapshots: %s',
  async (tsumogiri) => {
    const redis = new RedisClientMock();
    const id = '00000000-0000-4000-8000-000000000009';
    const players = [1, 2, 3, 4];
    const match = new LiveMatch(redis, id, { players, lobbyId: 0 }, { seed: 'tile-highlights' });
    match.setSpectatorFeed(
      new SpectatorFeed(
        redis,
        id,
        0,
        players.map((player) => ({
          id: player,
          name: String(player),
        })),
        0
      )
    );
    const discards: ActionEgressTileDiscarded[] = [];
    let draw: (ActionEgressTileTaken & { requestId: number }) | undefined;
    await redis.subscribe<LiveMatchUpdate>(liveGameEgress(id), (update) => {
      if (update.type === 'action' && update.action.type === 'egress_tileDiscarded')
        discards.push(update.action);
      if (
        update.type === 'action' &&
        update.player === 1 &&
        update.action.type === 'egress_tileTaken'
      )
        draw = update.action as typeof draw;
    });
    await match.connect();
    try {
      for (const player of players)
        await match.receive({ type: 'ready', player, connectionId: String(player) });
      if (!draw) throw new Error('Expected dealer draw');
      const tile = tsumogiri
        ? draw.status.takenTile
        : match.engine.state.roundState.hands[1].find(
            (candidate) => candidate !== draw!.status.takenTile
          )!;
      await match.receive({
        type: 'reaction',
        player: 1,
        requestId: draw.requestId,
        reaction: { type: 'discardTile', player: 1, tile },
      });
      expect(discards).toHaveLength(4);
      for (const discard of discards) {
        expect(discard.status.isTsumogiri).toBe(tsumogiri);
        expect(Object.keys(discard.status).sort()).toEqual(
          [
            'discardedTile',
            'isTsumogiri',
            'isRiichi',
            'isFuriten',
            'canRon',
            'canKan',
            'canPon',
            'canChi',
          ].sort()
        );
      }
      const snapshot = await new SpectatorReader(redis).join(id);
      if (snapshot.status !== 'watching') throw new Error('Expected released table');
      expect(snapshot.entry.state?.frame.tsumogiri).toEqual(tsumogiri ? [tile] : []);
      expect(snapshot.entry.state?.frame.discards[0]).toContain(tile);
      const restored = await new SpectatorReader(redis).join(id);
      expect(restored).toEqual(snapshot);
    } finally {
      await match.close();
    }
  }
);
