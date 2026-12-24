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
import { LiveMatch } from './LiveMatch';
import { makeScenario, type Scenario } from '../../tests/multiplayerScenarios';

async function setup(scenario: Scenario) {
  const redis = new RedisClientMock();
  const match = new LiveMatch(redis, scenario, { players: [1, 2, 3, 4], lobbyId: 0 });
  const next = match.engine.nextRound.bind(match.engine);
  match.engine.nextRound = () => next(makeScenario(scenario, match.engine.state));
  const updates: LiveMatchUpdate[] = [];
  const requests = new Map<number, EgressActionRequiringResponse & { requestId: number }>();
  const snapshots = new Map<number, ServerSideServerToClientPayloads['gameSnapshot']>();
  await redis.subscribe<LiveMatchUpdate>(liveGameEgress(match.gameId), (update) => {
    updates.push(update);
    if (update.type === 'action' && update.action.requestId)
      requests.set(
        update.player!,
        update.action as EgressActionRequiringResponse & { requestId: number }
      );
    if (update.type === 'snapshot') snapshots.set(update.player!, update.snapshot);
  });
  const react = (
    player: number,
    reaction: PlayerIngressReaction,
    requestId = requests.get(player)!.requestId
  ) => match.receive({ type: 'reaction', player, requestId, reaction });
  await match.connect();
  for (const player of [1, 2, 3, 4])
    await match.receive({ type: 'ready', player, connectionId: String(player) });
  const draw = requests.get(1) as ActionEgressTileTaken;
  await react(1, { type: 'discardTile', player: 1, tile: draw.status.takenTile });
  const chi = requests.get(2)!;
  const pon = requests.get(3)!;
  const ron = requests.get(4)!;
  if (
    chi.type !== 'egress_tileDiscarded' ||
    pon.type !== 'egress_tileDiscarded' ||
    ron.type !== 'egress_tileDiscarded'
  )
    throw new Error('Expected discard offers');
  expect(chi.status.canChi).toHaveLength(scenario === 'pon-ron-chi' ? 1 : 3);
  expect(pon.status.canPon).not.toBe(false);
  expect(ron.status.canRon).toBe(scenario.startsWith('ron-'));
  const meld: MeldPon = {
    type: 'pon',
    takenId: draw.status.takenTile,
    takenFrom: 1,
    tileIds: [...(pon.status.canPon as number[][])[0], draw.status.takenTile],
  };
  return { match, react, updates, requests, snapshots, chi, pon, meld };
}

it.each([false, true])(
  'announces Ron without waiting for Chi or Pon, even after an earlier Chi response: %s',
  async (acceptedChi) => {
    const game = await setup('ron-priority');
    try {
      if (acceptedChi)
        await game.react(2, {
          type: 'declareMeld',
          player: 2,
          meld: {
            type: 'chi',
            takenId: game.chi.status.discardedTile,
            takenFrom: 1,
            tileIds: [...(game.chi.status.canChi as number[][])[0], game.chi.status.discardedTile],
          },
        });
      const start = game.updates.length;
      await game.react(4, { type: 'declareRon', player: 4 });
      const result = game.snapshots.get(2)!.roundResult!.action.status;
      expect(result.type).toBe('ron');
      if (result.type !== 'ron') throw new Error('Expected Ron');
      expect(result.wins.map((win) => win.winnerId)).toEqual([4]);
      for (const player of [1, 2, 3, 4]) {
        const actions = game.updates
          .slice(start)
          .flatMap((update) =>
            update.type === 'action' && update.player === player ? [update.action] : []
          );
        expect(actions.map((action) => action.type)).toEqual([
          'egress_ronDeclared',
          'egress_endOfRoundConfirmation',
        ]);
        expect(game.snapshots.get(player)!.timing!.clocks[player].kind).toBe('roundResults');
      }
      const scores = { ...game.match.engine.state.scores };
      await game.react(3, { type: 'declareMeld', player: 3, meld: game.meld }, game.pon.requestId);
      await game.react(2, { type: 'pass', player: 2 }, game.chi.requestId);
      expect(game.match.engine.state.scores).toEqual(scores);
      expect(game.match.engine.state.roundState.melds[3] ?? []).toEqual([]);
    } finally {
      await game.match.close();
    }
  }
);

it.each(['declareRon', 'pass'] as const)(
  'cancels Chi immediately but preserves another winner who chooses %s',
  async (response) => {
    const game = await setup('ron-multiple');
    try {
      const start = game.updates.length;
      const clock = game.snapshots.get(3)!.timing!.clocks[3];
      await game.react(4, { type: 'declareRon', player: 4 });
      expect(game.snapshots.get(2)!.roundResult).toBeUndefined();
      expect(game.snapshots.get(2)!.timing!.clocks[2]).toBeUndefined();
      expect(game.snapshots.get(3)!.timing!.clocks[3]).toEqual(clock);
      expect(game.updates.slice(start).filter((update) => update.type === 'action')).toHaveLength(
        4
      );
      await game.match.receive({ type: 'connected', player: 3, connectionId: 'reconnect' });
      const request = game.requests.get(3)!;
      expect(request).toMatchObject({
        requestId: game.pon.requestId,
        status: { canRon: true, canPon: false, canChi: false, canKan: false },
      });
      await game.react(3, { type: 'declareMeld', player: 3, meld: game.meld });
      expect(game.snapshots.get(3)!.roundResult).toBeUndefined();
      await game.react(3, { type: response, player: 3 });
      const result = game.snapshots.get(2)!.roundResult!.action.status;
      if (result.type !== 'ron') throw new Error('Expected Ron');
      expect(result.wins.map((win) => win.winnerId).sort((a, b) => a - b)).toEqual(
        response === 'declareRon' ? [3, 4] : [4]
      );
      const announcements = game.updates.flatMap((update) =>
        update.type === 'action' &&
        update.player === 2 &&
        update.action.type === 'egress_ronDeclared'
          ? update.action.player
          : []
      );
      expect(announcements).toEqual(response === 'declareRon' ? [4, 3] : [4]);
    } finally {
      await game.match.close();
    }
  }
);

it.each(['pon-priority', 'kan-priority'] as const)(
  'resolves %s without waiting for Chi',
  async (scenario) => {
    const game = await setup(scenario);
    try {
      const meld: Meld =
        scenario === 'pon-priority'
          ? game.meld
          : {
              ...game.meld,
              type: 'daiminkan',
              tileIds: [
                ...game.match.engine.state.roundState.hands[3].filter(
                  (id) => Math.floor(id / 4) === 3
                ),
                game.meld.takenId,
              ],
            };
      await game.react(3, { type: 'declareMeld', player: 3, meld });
      expect(game.match.engine.state.roundState.melds[3]).toEqual([meld]);
      expect(game.snapshots.get(2)!.timing!.clocks[2]).toBeUndefined();
      expect(game.requests.get(3)!.type).toBe(
        scenario === 'pon-priority' ? 'meldDeclared' : 'egress_tileTaken'
      );
      await game.react(
        2,
        {
          type: 'declareMeld',
          player: 2,
          meld: {
            type: 'chi',
            takenFrom: 1,
            takenId: game.meld.takenId,
            tileIds: [...(game.chi.status.canChi as number[][])[0], game.meld.takenId],
          },
        },
        game.chi.requestId
      );
      expect(game.match.engine.state.roundState.melds[2]).toBeUndefined();
    } finally {
      await game.match.close();
    }
  }
);

it('cancels Chi after Pon while allowing an outstanding Ron to override that Pon', async () => {
  const game = await setup('ron-multiple');
  try {
    await game.react(3, { type: 'declareMeld', player: 3, meld: game.meld });
    expect(game.snapshots.get(2)!.timing!.clocks[2]).toBeUndefined();
    expect(game.snapshots.get(4)!.timing!.clocks[4].kind).toBe('decision');
    expect(game.match.engine.state.roundState.melds[3]).toBeUndefined();
    await game.react(4, { type: 'declareRon', player: 4 });
    expect(game.snapshots.get(2)!.roundResult!.action.status.type).toBe('ron');
    expect(game.match.engine.state.roundState.melds[3]).toBeUndefined();
  } finally {
    await game.match.close();
  }
});

it('removes only Chi from a remaining Ron offer without restarting its clock', async () => {
  const game = await setup('pon-ron-chi');
  try {
    const clock = game.snapshots.get(2)!.timing!.clocks[2];
    await game.react(3, { type: 'declareMeld', player: 3, meld: game.meld });
    expect(game.requests.get(2)).toMatchObject({
      requestId: game.chi.requestId,
      status: { canRon: true, canChi: false },
    });
    expect(game.snapshots.get(2)!.timing!.clocks[2]).toEqual(clock);
    await game.react(2, { type: 'declareRon', player: 2 });
    const result = game.snapshots.get(2)!.roundResult!.action.status;
    if (result.type !== 'ron') throw new Error('Expected Ron');
    expect(result.wins.map((win) => win.winnerId)).toEqual([2]);
  } finally {
    await game.match.close();
  }
});

it.each([false, true])(
  'Ron overrides an open Kan, whether its response was already submitted: %s',
  async (acceptedKan) => {
    const game = await setup('ron-kan');
    try {
      expect(game.pon.status.canKan).toBe(true);
      const kan: MeldDaiminkan = {
        ...game.meld,
        type: 'daiminkan',
        tileIds: [
          ...game.match.engine.state.roundState.hands[3].filter((id) => Math.floor(id / 4) === 3),
          game.meld.takenId,
        ],
      };
      if (acceptedKan) await game.react(3, { type: 'declareMeld', player: 3, meld: kan });
      await game.react(4, { type: 'declareRon', player: 4 });
      expect(game.snapshots.get(3)!.roundResult!.action.status.type).toBe('ron');
      expect(game.match.engine.state.roundState.melds[3]).toBeUndefined();
      await game.react(3, { type: 'declareMeld', player: 3, meld: kan }, game.pon.requestId);
      expect(game.match.engine.state.roundState.melds[3]).toBeUndefined();
    } finally {
      await game.match.close();
    }
  }
);
