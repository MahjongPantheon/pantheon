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

it('projects only the receiving player furiten flag and preserves it on reconnect', async () => {
  const redis = new RedisClientMock();
  const match = new LiveMatch(redis, 'private-furiten', { players: [1, 2, 3, 4], lobbyId: 0 });
  const next = match.engine.nextRound.bind(match.engine);
  match.engine.nextRound = () => {
    const round = makeScenario('ron', match.engine.state);
    round.state.roundState.wall = round.state.roundState.wall.filter((id) => id !== 3);
    round.state.roundState.discards[2] = [3];
    next(round);
  };
  const snapshots = new Map<number, ServerSideServerToClientPayloads['gameSnapshot']>();
  await redis.subscribe<LiveMatchUpdate>(liveGameEgress(match.gameId), (update) => {
    if (update.type === 'snapshot') snapshots.set(update.player!, update.snapshot);
  });
  await match.connect();
  try {
    for (const player of [1, 2, 3, 4])
      await match.receive({ type: 'ready', player, connectionId: String(player) });
    expect(snapshots.get(1)?.isFuriten).toBe(false);
    expect(snapshots.get(2)?.isFuriten).toBe(true);
    expect(snapshots.get(3)?.isFuriten).toBe(false);
    for (const snapshot of snapshots.values()) {
      expect(typeof snapshot.isFuriten).toBe('boolean');
      expect(snapshot).not.toHaveProperty('furitenByPlayer');
    }
    await match.receive({ type: 'connected', player: 2, connectionId: 'reload' });
    expect(snapshots.get(2)?.isFuriten).toBe(true);
  } finally {
    await match.close();
  }
});

it.each([
  { scenario: 'ron', riichi: false },
  { scenario: 'ron', riichi: true },
  { scenario: 'furiten-no-yaku', riichi: false },
] as const)(
  'projects missed wins privately through reconnect ($scenario, riichi=$riichi)',
  async ({ scenario, riichi }) => {
    const redis = new RedisClientMock();
    const match = new LiveMatch(redis, 'passed-ron-' + riichi, {
      players: [1, 2, 3, 4],
      lobbyId: 0,
    });
    const next = match.engine.nextRound.bind(match.engine);
    match.engine.nextRound = () => {
      const round = makeScenario(scenario, match.engine.state);
      const hands = round.state.roundState.hands;
      if (scenario === 'ron') [hands[2], hands[3]] = [hands[3], hands[2]];
      if (riichi) round.state.roundState.riichi[3] = 1;
      next(round);
    };
    const snapshots = new Map<number, ServerSideServerToClientPayloads['gameSnapshot']>();
    const requests = new Map<number, EgressActionRequiringResponse & { requestId: number }>();
    const discards: ActionEgressTileDiscarded[] = [];
    await redis.subscribe<LiveMatchUpdate>(liveGameEgress(match.gameId), (update) => {
      if (update.type === 'snapshot') snapshots.set(update.player!, update.snapshot);
      if (
        update.type === 'action' &&
        update.player === 3 &&
        update.action.type === 'egress_tileDiscarded'
      )
        discards.push(update.action);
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
      await react(1, {
        type: 'discardTile',
        player: 1,
        tile: draw.status.takenTile,
        riichi: false,
      });
      expect(discards[0].status).toMatchObject({
        canRon: scenario === 'ron',
        isFuriten: scenario === 'furiten-no-yaku',
      });
      if (scenario === 'ron') await react(3, { type: 'pass', player: 3 });
      for (const player of [2, 4]) {
        if (requests.get(player)?.type === 'egress_tileDiscarded')
          await react(player, { type: 'pass', player });
      }
      await match.receive({ type: 'connected', player: 3, connectionId: 'reload' });
      expect(snapshots.get(3)?.isFuriten).toBe(true);
      expect(snapshots.get(1)?.isFuriten).toBe(false);
      const nextDraw = requests.get(2) as ActionEgressTileTaken;
      if (scenario === 'furiten-no-yaku') {
        const waits = match.engine.roundState!.getHandWaits(3);
        expect(waits).toEqual([
          { tileType: 0, han: 0 },
          { tileType: 3, han: expect.any(Number) },
        ]);
        expect(waits[1].han).toBeGreaterThan(0);
      }
      await react(2, {
        type: 'discardTile',
        player: 2,
        tile: nextDraw.status.takenTile,
        riichi: false,
      });
      expect(discards[1].status).toMatchObject({ canRon: false, isFuriten: true });
      if (scenario === 'furiten-no-yaku') {
        // A Chi request is open, but even a direct Ron attempt must be rejected.
        expect(requests.get(3)).toMatchObject({
          type: 'egress_tileDiscarded',
          status: { discardedTile: nextDraw.status.takenTile },
        });
        await react(3, { type: 'declareRon', player: 3 });
      }
      for (const player of [1, 3, 4]) {
        if (requests.get(player)?.type === 'egress_tileDiscarded')
          await react(player, { type: 'pass', player });
      }
      expect(match.engine.roundState!.checkFuriten(3)).toBe(riichi);
      const ownDraw = requests.get(3) as ActionEgressTileTaken;
      expect(ownDraw.type).toBe('egress_tileTaken');
      expect(ownDraw.status.isFuriten).toBe(riichi);
      if (scenario === 'furiten-no-yaku') expect(ownDraw.status.canTsumo).toBe(true);
    } finally {
      await match.close();
    }
  }
);
