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
import { makeScenario } from '../../tests/multiplayerScenarios';
import { LiveMatch } from './LiveMatch';

it.each(['pon', 'chi'] as const)(
  'keeps %s available without a yaku, ignores unoffered Ron and publishes the following discard waits',
  async (type) => {
    const redis = new RedisClientMock();
    const match = new LiveMatch(redis, type + '-no-yaku', { players: [1, 2, 3, 4], lobbyId: 0 });
    const next = match.engine.nextRound.bind(match.engine);
    match.engine.nextRound = () => next(makeScenario(`${type}-no-yaku`, match.engine.state));
    const updates: LiveMatchUpdate[] = [];
    const requests = new Map<number, EgressActionRequiringResponse & { requestId: number }>();
    await redis.subscribe<LiveMatchUpdate>(liveGameEgress(match.gameId), (update) => {
      updates.push(update);
      if (update.type === 'action' && update.action.requestId)
        requests.set(
          update.player!,
          update.action as EgressActionRequiringResponse & { requestId: number }
        );
    });
    const react = (player: number, reaction: PlayerIngressReaction) =>
      match.receive({
        type: 'reaction',
        player,
        reaction,
        requestId: requests.get(player)!.requestId,
      });
    await match.connect();
    try {
      for (const player of [1, 2, 3, 4])
        await match.receive({ type: 'ready', player, connectionId: String(player) });
      const draw = requests.get(1) as ActionEgressTileTaken;
      await react(1, { type: 'discardTile', player: 1, tile: draw.status.takenTile });
      const offer = requests.get(2)!;
      if (offer.type !== 'egress_tileDiscarded') throw new Error('Expected discard offer');
      const choices = type === 'pon' ? offer.status.canPon : offer.status.canChi;
      if (!Array.isArray(choices)) throw new Error('Expected meld choices');
      expect(offer.status.canRon).toBe(false);
      const before = JSON.stringify(match.engine.state);
      const count = updates.length;
      await react(2, { type: 'declareRon', player: 2 });
      expect(updates).toHaveLength(count);
      expect(JSON.stringify(match.engine.state)).toBe(before);
      expect(requests.get(2)).toBe(offer);
      const meld: MeldPon | MeldChi = {
        type,
        tileIds: [...choices[0], offer.status.discardedTile],
        takenId: offer.status.discardedTile,
        takenFrom: 1,
      };
      await react(2, { type: 'declareMeld', player: 2, meld });
      for (const player of [3, 4])
        if (requests.get(player)?.type === 'egress_tileDiscarded')
          await react(player, { type: 'pass', player });
      const discard = requests.get(2)!;
      if (discard.type !== 'meldDeclared') throw new Error('Expected post-call discard request');
      expect(match.engine.state.roundState.melds[2]).toEqual([meld]);
      const pair = match.engine.state.roundState.hands[2].filter(
        (tile) => Math.floor(tile / 4) === 28
      );
      expect(discard.discardWaits?.[pair[0]]).toEqual([{ tileType: 28, han: 0 }]);
      await match.receive({ type: 'connected', player: 2, connectionId: 'reconnect' });
      expect(requests.get(2)).toEqual(discard);
      await react(2, { type: 'discardTile', player: 2, tile: pair[0] });
      expect(match.engine.state.roundState.discards[2]).toContain(pair[0]);
    } finally {
      await match.close();
    }
  }
);

it.each(['daiminkan', 'ankan', 'shominkan'] as const)(
  'keeps no-yaku wait previews after %s while allowing a valid Rinshan win',
  async (type) => {
    const redis = new RedisClientMock();
    const match = new LiveMatch(redis, type + '-no-yaku', {
      players: [1, 2, 3, 4],
      lobbyId: 0,
    });
    const next = match.engine.nextRound.bind(match.engine);
    match.engine.nextRound = () => next(makeScenario(`${type}-no-yaku`, match.engine.state));
    const requests = new Map<number, EgressActionRequiringResponse & { requestId: number }>();
    await redis.subscribe<LiveMatchUpdate>(liveGameEgress(match.gameId), (update) => {
      if (update.type === 'action' && update.action.requestId)
        requests.set(
          update.player!,
          update.action as EgressActionRequiringResponse & { requestId: number }
        );
    });
    const react = (player: number, reaction: PlayerIngressReaction) =>
      match.receive({
        type: 'reaction',
        player,
        reaction,
        requestId: requests.get(player)!.requestId,
      });
    await match.connect();
    try {
      for (const player of [1, 2, 3, 4])
        await match.receive({ type: 'ready', player, connectionId: String(player) });
      const draw = requests.get(1) as ActionEgressTileTaken;
      const actor = type === 'daiminkan' ? 2 : 1;
      let meld: Meld;
      if (type === 'daiminkan') {
        await react(1, { type: 'discardTile', player: 1, tile: draw.status.takenTile });
        const offer = requests.get(actor) as ActionEgressTileDiscarded;
        expect(offer.status.canKan).toBe(true);
        expect(offer.status.canRon).toBe(false);
        meld = {
          type,
          tileIds: [
            ...match.engine.state.roundState.hands[actor].filter(
              (tile) => Math.floor(tile / 4) === Math.floor(draw.status.takenTile / 4)
            ),
            draw.status.takenTile,
          ],
          takenId: draw.status.takenTile,
          takenFrom: 1,
        };
      } else if (type === 'ankan') {
        if (!Array.isArray(draw.status.canAnkan)) throw new Error('Expected Ankan offer');
        meld = { type, tileIds: draw.status.canAnkan[0] };
      } else {
        if (!Array.isArray(draw.status.canShominkan)) throw new Error('Expected Shominkan offer');
        const [tiles, upgradeTileId] = draw.status.canShominkan[0];
        const pon = match.engine.state.roundState.melds[actor][0] as MeldPon;
        meld = { ...pon, type, tileIds: [...tiles, upgradeTileId], upgradeTileId };
      }
      const wallBefore = match.engine.state.roundState.wall.length;
      const replacement = match.engine.state.roundState.deadWall[0];
      await react(actor, { type: 'declareMeld', player: actor, meld });
      for (const player of [1, 2, 3, 4]) {
        if (player === actor) continue;
        const pending = requests.get(player);
        if (
          pending?.type === 'egress_tileDiscarded' ||
          pending?.type === 'egress_ankanDeclared' ||
          pending?.type === 'egress_shominkanDeclared'
        )
          await react(player, { type: 'pass', player });
      }
      const taken = requests.get(actor)!;
      if (taken.type !== 'egress_tileTaken') throw new Error('Expected replacement draw');
      expect(taken.status.takenTile).toBe(replacement);
      expect(taken.status.canTsumo).toBe(true);
      expect(match.engine.state.roundState.melds[actor]).toContainEqual(meld);
      expect(match.engine.state.roundState.wall).toHaveLength(wallBefore - 1);
      expect(taken.discardWaits?.[replacement]).toEqual([{ tileType: 28, han: 0 }]);
      await match.receive({ type: 'connected', player: actor, connectionId: 'reconnect' });
      expect(requests.get(actor)).toEqual(taken);
      await react(actor, { type: 'discardTile', player: actor, tile: replacement });
      expect(match.engine.state.roundState.discards[actor]).toContain(replacement);
    } finally {
      await match.close();
    }
  }
);
