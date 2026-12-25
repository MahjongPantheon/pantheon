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

import { RoundStateManager } from '../RoundStateManager/RoundStateManager';
import { RedisClientMock } from '../../util/RedisClient';
import { aiGameEgress, type AiMatchUpdate } from '../../util/redisSchema';
import { LiveMatch } from './LiveMatch';
import { makeScenario } from '../../tests/multiplayerScenarios';
import { RulesetConfig, TurnDuration } from 'tsclients/proto/atoms.pb';
import { eventRuleset } from '../../services/mimir/eventRuleset';
import { SpectatorFeed, SpectatorReader } from '../../services/spectator/SpectatorFeed';
import { vi } from 'vitest';
import { availableStickers } from '../../../../Common/stickers';

it('authorizes stickers against the match character and unlocked bond, broadcasts without table actions, and includes the delayed feed', async () => {
  const redis = new RedisClientMock();
  const id = '00000000-0000-4000-8000-000000000088';
  const match = new LiveMatch(
    redis,
    id,
    { players: [1, 2, 3, 4], lobbyId: 0 },
    {
      loadStickerProfiles: async () => [
        { id: 1, characterId: 'female7', bondUnlocked: true },
        { id: 2, characterId: 'female7', bondUnlocked: false },
      ],
    }
  );
  const updates: AiMatchUpdate[] = [];
  await redis.subscribe<AiMatchUpdate>(aiGameEgress(id), (update) => {
    updates.push(update);
  });
  match.setSpectatorFeed(
    new SpectatorFeed(
      redis,
      id,
      0,
      [1, 2, 3, 4].map((playerId) => ({ id: playerId, name: String(playerId) })),
      0
    )
  );
  await match.connect();
  try {
    for (const player of [1, 2, 3, 4])
      await match.receive({ type: 'ready', player, connectionId: String(player) });
    const bond = availableStickers({ characterId: 'female7', bondUnlocked: true }).find(
      (entry) => entry.outfit === 'bond'
    )!.id;
    const main = availableStickers({ characterId: 'female7', bondUnlocked: false })[0].id;
    const before = JSON.stringify(match.engine.state);
    updates.length = 0;
    await match.receive({ type: 'sticker', player: 2, stickerId: bond });
    await match.receive({ type: 'sticker', player: 1, stickerId: 'female1.basic.smile' });
    await match.receive({ type: 'sticker', player: 99, stickerId: main });
    expect(updates).toEqual([]);
    await match.receive({ type: 'sticker', player: 1, stickerId: bond });
    await match.receive({ type: 'sticker', player: 1, stickerId: bond });
    await match.receive({ type: 'sticker', player: 2, stickerId: main });
    expect(updates.map((update) => update.type)).toEqual(['sticker', 'sticker']);
    expect(JSON.stringify(match.engine.state)).toBe(before);
    const broadcast = await new SpectatorReader(redis).join(id);
    expect(broadcast.status).toBe('watching');
    if (broadcast.status === 'watching')
      expect(broadcast.entry.state?.sticker).toMatchObject({ player: 2, stickerId: main });
    await match.receive({ type: 'disconnected', player: 2, connectionId: '2' });
    await match.receive({ type: 'sticker', player: 2, stickerId: main });
    expect(updates.filter((update) => update.type === 'sticker')).toHaveLength(2);
  } finally {
    await match.close();
  }
});

it('broadcasts riichi on the correct zero-based discard position after JSON transport', async () => {
  const redis = new RedisClientMock();
  const id = '00000000-0000-4000-8000-000000000007';
  const match = new LiveMatch(redis, id, { players: [1, 2, 3, 4], lobbyId: 0 });
  const next = match.engine.nextRound.bind(match.engine);
  match.engine.nextRound = () => next(makeScenario('riichi', match.engine.state));
  let draw: (ActionEgressTileTaken & { requestId?: number }) | undefined;
  await redis.subscribe<AiMatchUpdate>(aiGameEgress(id), (update) => {
    if (update.type === 'action' && update.action.type === 'egress_tileTaken') draw = update.action;
  });
  match.setSpectatorFeed(
    new SpectatorFeed(
      redis,
      id,
      0,
      [1, 2, 3, 4].map((personId) => ({ id: personId, name: String(personId) })),
      0
    )
  );
  await match.connect();
  try {
    for (const player of [1, 2, 3, 4])
      await match.receive({ type: 'ready', player, connectionId: String(player) });
    const reader = new SpectatorReader(redis);
    const initial = await reader.join(id);
    if (initial.status !== 'watching') throw new Error('Expected released table');
    expect(initial.entry.state?.frame.riichi).toEqual([undefined, undefined, undefined, undefined]);
    if (!draw || typeof draw.status.canRiichi !== 'object') throw new Error('Missing riichi offer');
    await match.receive({
      type: 'reaction',
      player: 1,
      requestId: draw.requestId!,
      reaction: {
        type: 'discardTile',
        player: 1,
        tile: Number(Object.keys(draw.status.canRiichi)[0]),
        riichi: true,
      },
    });
    const declared = await reader.join(id);
    if (declared.status !== 'watching') throw new Error('Expected released declaration');
    expect(declared.entry.state?.frame.riichi).toEqual([0, undefined, undefined, undefined]);
    await match.receive({
      type: 'sticker',
      player: 2,
      stickerId: availableStickers({ characterId: 'female1', bondUnlocked: false })[0].id,
    });
    const reaction = await reader.join(id);
    if (reaction.status !== 'watching') throw new Error('Expected released reaction');
    expect(reaction.entry.state?.sticker?.player).toBe(2);
    expect(reaction.entry.state?.frame).toEqual(declared.entry.state?.frame);
  } finally {
    await match.close();
  }
});

it('projects hands without the wall or offers and archives the replay at final settlement', async () => {
  const redis = new RedisClientMock();
  const id = '00000000-0000-4000-8000-000000000006';
  const archive = vi.fn();
  const record = vi.fn();
  const match = new LiveMatch(
    redis,
    id,
    { players: [1, 2, 3, 4], lobbyId: 12 },
    { onReplayCompleted: archive, onCompleted: record }
  );
  const next = match.engine.nextRound.bind(match.engine);
  match.engine.nextRound = () => next(makeScenario('tsumo', match.engine.state));
  const pending = new Map<number, number>();
  let finalResult: SessionResult | undefined;
  await redis.subscribe<AiMatchUpdate>(aiGameEgress(id), (update) => {
    if (update.type === 'ended') finalResult = update.result;
    if (update.type === 'action' && update.action.requestId)
      pending.set(update.player!, update.action.requestId);
  });
  match.setSpectatorFeed(
    new SpectatorFeed(
      redis,
      id,
      12,
      [1, 2, 3, 4].map((personId) => ({ id: personId, name: String(personId) })),
      0
    )
  );
  await match.connect();
  try {
    for (const player of [1, 2, 3, 4])
      await match.receive({ type: 'ready', player, connectionId: String(player) });
    const joined = await new SpectatorReader(redis).join(id);
    if (joined.status !== 'watching') throw new Error('Expected released table');
    expect(joined.entry.state!.frame.hands).toEqual(
      [1, 2, 3, 4].map((player) => match.engine.state.roundState.hands[player])
    );
    const json = JSON.stringify(joined);
    for (const privateField of [
      '"wall"',
      '"deadWall"',
      '"canRon"',
      '"canTsumo"',
      '"discardWaits"',
      '"seed"',
    ])
      expect(json).not.toContain(privateField);
    // The final round persists before player confirmations and close().
    match.engine.state.sessionFinished = true;
    await match.receive({
      type: 'sticker',
      player: 2,
      stickerId: availableStickers({ characterId: 'female1', bondUnlocked: false })[0].id,
    });
    await match.receive({
      type: 'reaction',
      player: 1,
      requestId: pending.get(1)!,
      reaction: { type: 'declareTsumo', player: 1 },
    });
    expect(archive).toHaveBeenCalledOnce();
    expect(archive).toHaveBeenCalledWith(expect.objectContaining({ id }));
    expect(record).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ eventId: 12, matchId: id, replayLink: expect.stringContaining(id) })
    );
    const result = await new SpectatorReader(redis).join(id);
    if (result.status !== 'watching') throw new Error('Expected delayed result');
    expect(result.entry.state?.roundResult?.status.type).toBe('tsumo');
    expect(JSON.stringify(result)).not.toContain('"deadWall"');
    expect(JSON.stringify(result)).not.toContain('"requestId"');
    for (const player of [1, 2, 3, 4])
      await match.receive({
        type: 'reaction',
        player,
        requestId: pending.get(player)!,
        reaction: { type: 'confirm', player },
      });
    expect(archive).toHaveBeenCalledOnce();
    expect(archive.mock.calls[0][0].rounds[0].stickers).toEqual([
      { cursor: 1, sticker: expect.objectContaining({ player: 2 }) },
    ]);
    expect(finalResult?.replayLink).toContain('/replay/' + id);
    expect(record).toHaveBeenCalledOnce();
  } finally {
    await match.close();
  }
});

it('submits the final common game to Mimir and replay storage while the broadcast is delayed', async () => {
  const redis = new RedisClientMock();
  const id = '00000000-0000-4000-8000-000000000007';
  const players = [1, 2, 3, 4];
  const archive = vi.fn();
  const rate = vi.fn().mockResolvedValue([]);
  const match = new LiveMatch(
    redis,
    id,
    { players, lobbyId: 0 },
    {
      onReplayCompleted: archive,
      onRankedCompleted: rate,
    }
  );
  const next = match.engine.nextRound.bind(match.engine);
  match.engine.nextRound = () => next(makeScenario('tsumo', match.engine.state));
  const pending = new Map<number, number>();
  const stop = await redis.subscribe<AiMatchUpdate>(aiGameEgress(id), (update) => {
    if (update.type === 'action' && update.action.requestId)
      pending.set(update.player!, update.action.requestId);
  });
  match.setSpectatorFeed(
    new SpectatorFeed(
      redis,
      id,
      0,
      players.map((player) => ({ id: player, name: String(player) })),
      300
    )
  );
  await match.connect();
  try {
    for (const player of players)
      await match.receive({ type: 'ready', player, connectionId: String(player) });
    expect(rate).not.toHaveBeenCalled();
    expect(archive).not.toHaveBeenCalled();
    match.engine.state.sessionFinished = true;
    await match.receive({
      type: 'reaction',
      player: 1,
      requestId: pending.get(1)!,
      reaction: { type: 'declareTsumo', player: 1 },
    });
    expect(rate).toHaveBeenCalledOnce();
    expect(archive).toHaveBeenCalledOnce();
    expect(JSON.parse(rate.mock.calls[0][0].game)).toEqual(archive.mock.calls[0][0]);
    for (const player of players)
      await match.receive({
        type: 'reaction',
        player,
        requestId: pending.get(player)!,
        reaction: { type: 'confirm', player },
      });
    expect(rate).toHaveBeenCalledOnce();
    expect(archive).toHaveBeenCalledOnce();
    expect((await new SpectatorReader(redis).join(id)).status).toBe('waiting');
  } finally {
    await match.close();
    await stop();
  }
});

it.each([
  [TurnDuration.TURN_DURATION_60_20, 60_000, 20_000],
  [TurnDuration.TURN_DURATION_30_10, 30_000, 10_000],
  [TurnDuration.TURN_DURATION_20_5, 20_000, 5000],
  [TurnDuration.TURN_DURATION_10_3, 10_000, 3000],
] as const)(
  'publishes event clocks and red-five configuration: %s',
  async (duration, reserveMs, turnMs) => {
    const redis = new RedisClientMock();
    const match = new LiveMatch(
      redis,
      `clock-${duration}`,
      { players: [1, 2, 3, 4], lobbyId: 1 },
      {
        ruleset: eventRuleset(
          RulesetConfig.initialize({
            startPoints: 40000,
            withAkadora: false,
            turnDuration: duration,
          })
        ),
        seed: 'custom-clocks',
      }
    );
    let snapshot: ServerSideServerToClientPayloads['gameSnapshot'] | undefined;
    await redis.subscribe<AiMatchUpdate>(aiGameEgress(match.gameId), (update) => {
      if (update.type === 'snapshot' && update.player === 1) snapshot = update.snapshot;
    });
    await match.connect();
    try {
      for (const player of [1, 2, 3, 4])
        await match.receive({ type: 'ready', player, connectionId: String(player) });
      await match.receive({ type: 'ready', player: 1, connectionId: 'reconnect' });
      expect(snapshot!.redDora).toBe(false);
      expect(snapshot!.scores[1]).toBe(40000);
      expect(snapshot!.timing?.turnMs).toBe(turnMs);
      expect(snapshot!.timing?.reserveMs[1]).toBe(reserveMs);
    } finally {
      await match.close();
    }
  }
);

it('publishes authoritative final standings only for completed sessions', async () => {
  for (const complete of [false, true]) {
    const redis = new RedisClientMock();
    const match = new LiveMatch(redis, 'final-' + complete, { players: [1, 2, 3, 4], lobbyId: 0 });
    const updates: AiMatchUpdate[] = [];
    await redis.subscribe<AiMatchUpdate>(aiGameEgress(match.gameId), (update) => {
      updates.push(update);
    });
    await match.connect();
    if (complete) {
      match.engine.state.currentRound = 12;
      for (const player of [1, 2, 3, 4])
        await match.receive({ type: 'ready', player, connectionId: String(player) });
    } else await match.close();
    expect(updates.at(-1)).toEqual({
      type: 'ended',
      ...(complete ? { result: { players: [1, 2, 3, 4], scores: match.engine.state.scores } } : {}),
    });
  }
});

it.each(['chi', 'pon', 'ankan', 'shominkan', 'daiminkan'] as const)(
  'announces %s to every player before the caller continues',
  async (scenario) => {
    const redis = new RedisClientMock();
    const match = new LiveMatch(redis, 'kan-order-' + scenario, {
      players: [1, 2, 3, 4],
      lobbyId: 1,
    });
    const next = match.engine.nextRound.bind(match.engine);
    match.engine.nextRound = () => next(makeScenario(scenario, match.engine.state));
    const updates: AiMatchUpdate[] = [];
    const pending = new Map<number, EgressActionRequiringResponse & { requestId: number }>();
    await redis.subscribe<AiMatchUpdate>(aiGameEgress(match.gameId), (update) => {
      updates.push(update);
      if (update.type === 'action' && update.action.requestId)
        pending.set(
          update.player!,
          update.action as EgressActionRequiringResponse & { requestId: number }
        );
    });
    const react = (player: number, reaction: PlayerIngressReaction) =>
      match.receive({
        type: 'reaction',
        player,
        requestId: pending.get(player)!.requestId,
        reaction,
      });
    await match.connect();
    try {
      for (const player of [1, 2, 3, 4])
        await match.receive({ type: 'ready', player, connectionId: String(player) });
      const before = match.engine.state.roundState.wall.length;
      let actor = 1;
      const draw = pending.get(1) as ActionEgressTileTaken;
      let meld: Meld;
      if (scenario === 'chi' || scenario === 'pon' || scenario === 'daiminkan') {
        await react(1, {
          type: 'discardTile',
          player: 1,
          tile: draw.status.takenTile,
          riichi: false,
        });
        actor = 2;
        const request = pending.get(actor) as ActionEgressTileDiscarded;
        const variants = scenario === 'chi' ? request.status.canChi : request.status.canPon;
        if (scenario !== 'daiminkan' && !Array.isArray(variants))
          throw new Error('Missing call choices');
        meld = {
          type: scenario,
          takenId: draw.status.takenTile,
          takenFrom: 1,
          tileIds: [
            ...(scenario === 'daiminkan'
              ? match.engine.state.roundState.hands[2].filter(
                  (id) => Math.floor(id / 4) === Math.floor(draw.status.takenTile / 4)
                )
              : (variants as number[][])[0]),
            draw.status.takenTile,
          ],
        };
        for (const player of [3, 4])
          if (pending.get(player)?.type === 'egress_tileDiscarded')
            await react(player, { type: 'pass', player });
      } else if (scenario === 'ankan') {
        if (!Array.isArray(draw.status.canAnkan)) throw new Error('Missing closed-kan choices');
        meld = { type: 'ankan', tileIds: draw.status.canAnkan[0] };
      } else {
        if (!Array.isArray(draw.status.canShominkan)) throw new Error('Missing added-kan choices');
        const [ids, upgradeTileId] = draw.status.canShominkan[0];
        const pon = match.engine.state.roundState.melds[1][0] as MeldPon;
        meld = { ...pon, type: 'shominkan', tileIds: [...ids, upgradeTileId], upgradeTileId };
      }
      const discardRequired = scenario === 'chi' || scenario === 'pon';
      const start = updates.length;
      await react(actor, { type: 'declareMeld', player: actor, meld });
      for (const player of [1, 2, 3, 4]) {
        const request = pending.get(player);
        if (
          request?.type === 'egress_ankanDeclared' ||
          request?.type === 'egress_shominkanDeclared'
        )
          await react(player, { type: 'pass', player });
      }
      for (const player of [1, 2, 3, 4]) {
        const actions = updates
          .slice(start)
          .filter((update) => update.type === 'action' && update.player === player)
          .map((update) => (update as Extract<AiMatchUpdate, { type: 'action' }>).action);
        const declaration = actions.findIndex(
          (action) => action.type === 'meldDeclared' && action.meld.type === scenario
        );
        const taken = actions.findIndex(
          (action) =>
            action.type === 'egress_tileTaken' || action.type === 'egress_tileTakenByOther'
        );
        expect(declaration).toBeGreaterThanOrEqual(0);
        expect(actions.filter((action) => action.type === 'meldDeclared')).toHaveLength(1);
        if (discardRequired) {
          expect(taken).toBe(-1);
          if (player === actor) expect(actions[declaration].requestId).toBeTypeOf('number');
          else expect(actions[declaration].requestId).toBeUndefined();
          const legal = (actions[declaration] as ActionMeldDeclared).discardableTiles;
          if (player === actor) {
            expect(legal?.length).toBeGreaterThan(0);
            expect(
              legal?.every((id) => match.engine.state.roundState.hands[actor].includes(id))
            ).toBe(true);
          } else expect(legal).toBeUndefined();
        } else {
          expect(taken).toBeGreaterThan(declaration);
          expect(actions[declaration].requestId).toBeUndefined();
          expect((actions[taken] as ActionEgressTileTaken).tilesRemaining).toBe(before - 1);
        }
      }
      expect(pending.get(actor)?.type).toBe(discardRequired ? 'meldDeclared' : 'egress_tileTaken');
    } finally {
      await match.close();
    }
  }
);

it('publishes the live-wall count after draws and reconnects without exposing tile identities', async () => {
  const redis = new RedisClientMock();
  const match = new LiveMatch(
    redis,
    'wall-count',
    {
      players: [1, 2, 3, 4],
      lobbyId: 1,
    },
    { seed: 'wall-count' }
  );
  const pending = new Map<number, EgressActionRequiringResponse & { requestId: number }>();
  let snapshot: ServerSideServerToClientPayloads['gameSnapshot'] | undefined;
  const draws: Array<{
    player?: number;
    action: ActionEgressTileTaken | ActionEgressTileTakenByOther;
  }> = [];
  await redis.subscribe<AiMatchUpdate>(aiGameEgress(match.gameId), (update) => {
    if (
      update.type === 'action' &&
      (update.action.type === 'egress_tileTaken' ||
        update.action.type === 'egress_tileTakenByOther')
    )
      draws.push({ player: update.player, action: update.action });
    if (update.type === 'snapshot' && update.player === 1) snapshot = update.snapshot;
    if (update.type === 'action' && update.action.requestId)
      pending.set(
        update.player!,
        update.action as EgressActionRequiringResponse & { requestId: number }
      );
  });
  await match.connect();
  try {
    for (const player of [1, 2, 3, 4])
      await match.receive({ type: 'ready', player, connectionId: String(player) });
    const initial = snapshot!.tilesRemaining!;
    expect(initial).toBe(match.engine.state.roundState.wall.length);
    expect(initial).toBeGreaterThan(0);
    expect(snapshot).not.toHaveProperty('wall');
    expect(snapshot!.indicators).toEqual(match.engine.roundState!.getIndicatorTiles());
    expect(snapshot!.redDora).toBe(match.engine.state.ruleset.akadora);
    expect(snapshot!.lastRound).toBe(match.engine.state.ruleset.tonpuusen ? 3 : 7);
    const draw = pending.get(1)!;
    if (draw.type !== 'egress_tileTaken') throw new Error('Expected dealer draw');
    expect(snapshot!.drawnTile).toEqual({ player: 1, tile: draw.status.takenTile });
    expect(draws).toHaveLength(4);
    expect(draws.map(({ action }) => action.tilesRemaining)).toEqual([
      initial,
      initial,
      initial,
      initial,
    ]);
    for (const { action } of draws.filter(({ player }) => player !== 1)) {
      expect(action.type).toBe('egress_tileTakenByOther');
      expect(action).not.toHaveProperty('status');
      expect(action).not.toHaveProperty('takenTile');
    }
    await match.receive({
      type: 'reaction',
      player: 1,
      requestId: draw.requestId,
      reaction: { type: 'discardTile', player: 1, tile: draw.status.takenTile, riichi: false },
    });
    for (const player of [2, 3, 4]) {
      const request = pending.get(player);
      if (request?.type === 'egress_tileDiscarded')
        await match.receive({
          type: 'reaction',
          player,
          requestId: request.requestId,
          reaction: { type: 'pass', player },
        });
    }
    expect(snapshot!.tilesRemaining).toBe(initial - 1);
    expect(snapshot!.drawnTile).toEqual({ player: 2, tile: -1 });
    expect(draws.slice(-4).map(({ action }) => action.tilesRemaining)).toEqual([
      initial - 1,
      initial - 1,
      initial - 1,
      initial - 1,
    ]);
    await match.receive({ type: 'ready', player: 1, connectionId: 'reloaded' });
    expect(snapshot!.tilesRemaining).toBe(match.engine.state.roundState.wall.length);
  } finally {
    await match.close();
  }
});

it('restores authoritative round results for both waiting and confirmed players, then clears them at a new deal', async () => {
  const redis = new RedisClientMock();
  const match = new LiveMatch(redis, 'round-results', { players: [1, 2, 3, 4], lobbyId: 1 });
  const next = match.engine.nextRound.bind(match.engine);
  match.engine.nextRound = () => next(makeScenario('tsumo', match.engine.state));
  const updates: AiMatchUpdate[] = [];
  const pending = new Map<number, EgressActionRequiringResponse & { requestId: number }>();
  await redis.subscribe<AiMatchUpdate>(aiGameEgress(match.gameId), (update) => {
    updates.push(update);
    if (update.type === 'action' && update.action.requestId)
      pending.set(
        update.player!,
        update.action as EgressActionRequiringResponse & { requestId: number }
      );
  });
  const snapshot = () => {
    const last = [...updates]
      .reverse()
      .find((update) => update.type === 'snapshot' && update.player === 1);
    if (last?.type !== 'snapshot') throw new Error('No snapshot');
    return last.snapshot;
  };
  await match.connect();
  try {
    for (const player of [1, 2, 3, 4])
      await match.receive({ type: 'ready', player, connectionId: String(player) });
    await match.receive({
      type: 'reaction',
      player: 1,
      requestId: pending.get(1)!.requestId,
      reaction: { type: 'declareTsumo', player: 1 },
    });
    const result = snapshot().roundResult!;
    expect(result.confirmed).toBe(false);
    expect(result.action.status.type).toBe('tsumo');
    expect(result.action.revealedHands).toEqual({
      1: {
        hand: match.engine.state.roundState.hands[1],
        drawnTile: match.engine.state.roundState.hands[1].at(-1),
      },
    });
    const publicResults = updates.filter(
      (update) => update.type === 'action' && update.action.type === 'egress_endOfRoundConfirmation'
    );
    expect(publicResults).toHaveLength(4);
    for (const update of publicResults) {
      if (update.type === 'action' && update.action.type === 'egress_endOfRoundConfirmation')
        expect(update.action.revealedHands).toEqual(result.action.revealedHands);
    }
    expect(result.action.settlement.scores[1].after).toBe(snapshot().scores[1]);
    await match.receive({
      type: 'reaction',
      player: 1,
      requestId: pending.get(1)!.requestId,
      reaction: { type: 'confirm', player: 1 },
    });
    await match.receive({ type: 'ready', player: 1, connectionId: 'reloaded' });
    expect(snapshot().roundResult).toEqual({ action: result.action, confirmed: true });
    for (const player of [2, 3, 4])
      await match.receive({
        type: 'reaction',
        player,
        requestId: pending.get(player)!.requestId,
        reaction: { type: 'confirm', player },
      });
    expect(snapshot().roundResult).toBeUndefined();
  } finally {
    await match.close();
  }
});

it.each([true, false])(
  'preserves tenpai hand reveals and event wait settings through draw results and reconnects (waits: %s)',
  async (waitPopups) => {
    const redis = new RedisClientMock();
    const match = new LiveMatch(
      redis,
      '00000000-0000-4000-8000-000000000008',
      {
        players: [1, 2, 3, 4],
        lobbyId: 1,
      },
      { ruleset: eventRuleset(RulesetConfig.initialize({ disableWaitPopups: !waitPopups })) }
    );
    match.setSpectatorFeed(
      new SpectatorFeed(
        redis,
        match.gameId,
        1,
        [1, 2, 3, 4].map((playerId) => ({ id: playerId, name: String(playerId) })),
        0
      )
    );
    const next = match.engine.nextRound.bind(match.engine);
    match.engine.nextRound = () => {
      const round = makeScenario('waits', match.engine.state);
      // Move the remaining live wall into rivers; the next discard exhausts the round.
      round.state.roundState.wall.splice(0).forEach((tile, index) => {
        (round.state.roundState.discards[(index % 4) + 1] ??= []).push(tile);
      });
      next(round);
    };
    const updates: AiMatchUpdate[] = [];
    const pending = new Map<number, EgressActionRequiringResponse & { requestId: number }>();
    await redis.subscribe<AiMatchUpdate>(aiGameEgress(match.gameId), (update) => {
      updates.push(update);
      if (update.type === 'action' && update.action.requestId)
        pending.set(
          update.player!,
          update.action as EgressActionRequiringResponse & { requestId: number }
        );
    });
    await match.connect();
    try {
      for (const player of [1, 2, 3, 4])
        await match.receive({ type: 'ready', player, connectionId: String(player) });
      await match.receive({
        type: 'reaction',
        player: 1,
        requestId: pending.get(1)!.requestId,
        reaction: { type: 'discardTile', player: 1, tile: 104, riichi: false },
      });
      for (const player of [2, 3, 4])
        if (pending.get(player)?.type === 'egress_tileDiscarded')
          await match.receive({
            type: 'reaction',
            player,
            requestId: pending.get(player)!.requestId,
            reaction: { type: 'pass', player },
          });
      const results = updates.flatMap((update) =>
        update.type === 'action' && update.action.type === 'egress_endOfRoundConfirmation'
          ? [update.action]
          : []
      );
      expect(results).toHaveLength(4);
      const expected = {
        1: {
          hand: match.engine.state.roundState.hands[1],
          waits: waitPopups ? match.engine.roundState!.getHandWaits(1) : [],
        },
      };
      expect(expected[1].waits.map((wait) => wait.tileType)).toEqual(
        waitPopups ? [19, 22, 25] : []
      );
      for (const result of results) {
        expect(result.status).toMatchObject({ type: 'draw', tenpaiIds: [1] });
        expect(result.revealedHands).toEqual(expected);
      }
      await match.receive({ type: 'ready', player: 2, connectionId: 'reloaded' });
      const snapshot = [...updates]
        .reverse()
        .find((update) => update.type === 'snapshot' && update.player === 2);
      if (snapshot?.type !== 'snapshot') throw new Error('Missing reconnect snapshot');
      expect(snapshot.snapshot.roundResult?.action.revealedHands).toEqual(expected);
      const spectator = await new SpectatorReader(redis).join(match.gameId);
      if (spectator.status !== 'watching') throw new Error('Expected released draw results');
      expect(spectator.entry.state?.roundResult?.revealedHands).toEqual(expected);
    } finally {
      await match.close();
    }
  }
);

it('uses canonical client melds with the claimed tile exactly once and rejects a stale request', async () => {
  const redis = new RedisClientMock();
  const match = new LiveMatch(redis, 'canonical-meld', { players: [1, 2, 3, 4], lobbyId: 1 });
  const next = match.engine.nextRound.bind(match.engine);
  match.engine.nextRound = () => next(makeScenario('chi', match.engine.state));
  const pending = new Map<number, EgressActionRequiringResponse & { requestId: number }>();
  let snapshot: ServerSideServerToClientPayloads['gameSnapshot'] | undefined;
  await redis.subscribe<AiMatchUpdate>(aiGameEgress(match.gameId), (update) => {
    if (update.type === 'snapshot' && update.player === 2) snapshot = update.snapshot;
    if (update.type === 'action' && update.action.requestId)
      pending.set(
        update.player!,
        update.action as EgressActionRequiringResponse & { requestId: number }
      );
  });
  await match.connect();
  try {
    for (const player of [1, 2, 3, 4])
      await match.receive({ type: 'ready', player, connectionId: String(player) });
    const draw = pending.get(1)! as ActionEgressTileTaken & { requestId: number };
    await match.receive({
      type: 'reaction',
      player: 1,
      requestId: draw.requestId,
      reaction: { type: 'discardTile', player: 1, tile: draw.status.takenTile },
    });
    const request = pending.get(2)! as ActionEgressTileDiscarded & { requestId: number };
    const own = (request.status.canChi as number[][])[1];
    for (const player of [2, 3, 4])
      await match.receive({
        type: 'reaction',
        player,
        requestId: pending.get(player)!.requestId,
        reaction:
          player === 2
            ? {
                type: 'declareMeld',
                player,
                meld: {
                  type: 'chi',
                  tileIds: [...own, request.status.discardedTile],
                  takenId: request.status.discardedTile,
                  takenFrom: 1,
                },
              }
            : { type: 'pass', player },
      });
    expect(match.engine.state.roundState.melds[2][0].tileIds).toEqual([
      ...own,
      draw.status.takenTile,
    ]);
    expect(match.engine.state.roundState.hands[2]).toHaveLength(11);
    expect(snapshot!.drawnTile).toBeUndefined();
    const before = JSON.stringify(match.engine.state);
    await match.receive({
      type: 'reaction',
      player: 1,
      requestId: draw.requestId,
      reaction: { type: 'discardTile', player: 1, tile: draw.status.takenTile },
    });
    expect(JSON.stringify(match.engine.state)).toBe(before);
  } finally {
    await match.close();
  }
});

it.each([
  { disableDoraHighlights: false, disableWaitPopups: false },
  { disableDoraHighlights: true, disableWaitPopups: false },
  { disableDoraHighlights: false, disableWaitPopups: true },
  { disableDoraHighlights: true, disableWaitPopups: true },
])(
  'propagates event assistance through joins, reconnects and broadcasts without computing disabled hints: %j',
  async (flags) => {
    const redis = new RedisClientMock();
    const match = new LiveMatch(
      redis,
      '00000000-0000-4000-8000-0000000000' +
        Number(flags.disableDoraHighlights) +
        Number(flags.disableWaitPopups),
      { players: [1, 2, 3, 4], lobbyId: 1 },
      {
        ruleset: eventRuleset(RulesetConfig.initialize({ startPoints: 25000, ...flags })),
        seed: 'event-assistance',
      }
    );
    const waits = vi.spyOn(RoundStateManager.prototype, 'getDiscardWaits').mockReturnValue({});
    let snapshot: ServerSideServerToClientPayloads['gameSnapshot'] | undefined;
    await redis.subscribe<AiMatchUpdate>(aiGameEgress(match.gameId), (update) => {
      if (update.type === 'snapshot' && update.player === 1) snapshot = update.snapshot;
    });
    match.setSpectatorFeed(
      new SpectatorFeed(
        redis,
        match.gameId,
        1,
        [1, 2, 3, 4].map((id) => ({ id, name: String(id) })),
        0
      )
    );
    await match.connect();
    try {
      for (const player of [1, 2, 3, 4])
        await match.receive({ type: 'ready', player, connectionId: String(player) });
      await match.receive({ type: 'ready', player: 1, connectionId: 'reconnect' });
      const expected = {
        doraHighlights: !flags.disableDoraHighlights,
        waitPopups: !flags.disableWaitPopups,
      };
      expect(snapshot).toMatchObject(expected);
      const broadcast = await new SpectatorReader(redis).join(match.gameId);
      expect(broadcast.status).toBe('watching');
      if (broadcast.status === 'watching') expect(broadcast.entry.state).toMatchObject(expected);
      if (flags.disableWaitPopups) {
        expect(waits).not.toHaveBeenCalled();
        expect(snapshot!.discardWaits).toBeUndefined();
      } else expect(waits).toHaveBeenCalled();
      expect(snapshot!.discardableTiles?.length).toBeGreaterThan(0);
    } finally {
      waits.mockRestore();
      await match.close();
    }
  }
);

it('limits a player to one reaction per playback even across two connections', async () => {
  const redis = new RedisClientMock();
  const match = new LiveMatch(
    redis,
    'reaction-rate',
    { players: [1, 2, 3, 4], lobbyId: 0 },
    { loadStickerProfiles: async () => [{ id: 1, characterId: 'female7', bondUnlocked: false }] }
  );
  const updates: AiMatchUpdate[] = [];
  await redis.subscribe<AiMatchUpdate>(aiGameEgress(match.gameId), (u) => updates.push(u));
  await match.connect();
  const clock = vi.spyOn(Date, 'now');
  try {
    for (const player of [1, 2, 3, 4])
      await match.receive({ type: 'ready', player, connectionId: String(player) });
    await match.receive({ type: 'connected', player: 1, connectionId: 'second' });
    const stickerId = availableStickers({ characterId: 'female7', bondUnlocked: false })[0].id;
    const count = () => updates.filter((u) => u.type === 'sticker').length;
    const now = Date.now();
    clock.mockReturnValue(now);
    await match.receive({ type: 'sticker', player: 1, stickerId });
    expect(count()).toBe(1);
    clock.mockReturnValue(now + 2199);
    await match.receive({ type: 'sticker', player: 1, stickerId });
    expect(count()).toBe(1);
    clock.mockReturnValue(now + 2200);
    await match.receive({ type: 'sticker', player: 1, stickerId });
    expect(count()).toBe(2);
  } finally {
    clock.mockRestore();
    await match.close();
  }
});
