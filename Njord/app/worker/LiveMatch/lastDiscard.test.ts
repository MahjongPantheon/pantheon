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

async function setup(remaining: number) {
  const redis = new RedisClientMock();
  const match = new LiveMatch(redis, 'last-discard-' + remaining, {
    players: [1, 2, 3, 4],
    lobbyId: 0,
  });
  const next = match.engine.nextRound.bind(match.engine);
  match.engine.nextRound = () => {
    // One discard can be called for chi, pon, kan, or ron by different players.
    const round = makeScenario('ron-kan', match.engine.state);
    round.state.roundState.discards[1] = round.state.roundState.wall.splice(remaining);
    next(round);
  };
  const requests = new Map<number, EgressActionRequiringResponse & { requestId: number }>();
  const snapshots = new Map<number, ServerSideServerToClientPayloads['gameSnapshot']>();
  await redis.subscribe<LiveMatchUpdate>(liveGameEgress(match.gameId), (update) => {
    if (update.type === 'action' && update.action.requestId)
      requests.set(
        update.player!,
        update.action as EgressActionRequiringResponse & { requestId: number }
      );
    if (update.type === 'snapshot') snapshots.set(update.player!, update.snapshot);
  });
  const react = (player: number, reaction: PlayerIngressReaction) =>
    match.receive({
      type: 'reaction',
      player,
      requestId: requests.get(player)!.requestId,
      reaction,
    });
  await match.connect();
  for (const player of [1, 2, 3, 4])
    await match.receive({ type: 'ready', player, connectionId: String(player) });
  const draw = requests.get(1) as ActionEgressTileTaken;
  await react(1, { type: 'discardTile', player: 1, tile: draw.status.takenTile });
  return { match, requests, snapshots, react, tile: draw.status.takenTile };
}

it('still offers chi, pon, kan, and ron when one live-wall tile remains', async () => {
  const game = await setup(1);
  try {
    expect((game.requests.get(2) as ActionEgressTileDiscarded).status.canChi).not.toBe(false);
    expect((game.requests.get(3) as ActionEgressTileDiscarded).status.canPon).not.toBe(false);
    expect((game.requests.get(3) as ActionEgressTileDiscarded).status.canKan).toBe(true);
    expect((game.requests.get(4) as ActionEgressTileDiscarded).status.canRon).toBe(true);
  } finally {
    await game.match.close();
  }
});

it.each(['declareRon', 'pass'] as const)(
  'allows only ron or pass on the final discard, then settles %s',
  async (response) => {
    const game = await setup(0);
    try {
      for (const player of [2, 3, 4]) {
        expect(game.requests.get(player)).toMatchObject({
          type: 'egress_tileDiscarded',
          status: { canChi: false, canPon: false, canKan: false },
        });
      }
      expect((game.requests.get(4) as ActionEgressTileDiscarded).status.canRon).toBe(true);
      // Forged melds cannot claim the tile while the final ron window is open.
      const tile = game.tile;
      for (const [player, meld] of [
        [2, { type: 'chi', tileIds: [tile - 8, tile - 4, tile], takenId: tile, takenFrom: 1 }],
        [3, { type: 'pon', tileIds: [tile, tile + 1, tile + 3], takenId: tile, takenFrom: 1 }],
        [
          3,
          {
            type: 'daiminkan',
            tileIds: [tile, tile + 1, tile + 2, tile + 3],
            takenId: tile,
            takenFrom: 1,
          },
        ],
      ] as const)
        await game.react(player, {
          type: 'declareMeld',
          player,
          meld: { ...meld, tileIds: [...meld.tileIds] },
        });
      expect(game.snapshots.get(4)?.roundResult).toBeUndefined();
      expect(Object.values(game.match.engine.state.roundState.melds).flat()).toEqual([]);
      await game.react(4, { type: response, player: 4 });
      for (const player of [1, 2, 3, 4]) {
        const result = game.snapshots.get(player)?.roundResult?.action.status;
        expect(result?.type).toBe(response === 'declareRon' ? 'ron' : 'draw');
        if (result?.type === 'ron') expect(result.wins.map((win) => win.winnerId)).toEqual([4]);
      }
    } finally {
      await game.match.close();
    }
  }
);
