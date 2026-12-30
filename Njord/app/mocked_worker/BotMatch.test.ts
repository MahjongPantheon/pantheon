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
import { RedisClientMock } from '../util/RedisClient';
import {
  aiGameEgress,
  aiGameInfo,
  gameData,
  lobbyEventsEgress,
  playerInGame,
  type AiMatchUpdate,
  type LobbyEventsEgressType,
  type LobbyEventEgressMatchReady,
} from '../util/redisSchema';
import { BotMatch } from './BotMatch';
import { createBotMatch } from './basic_bot';
import { BasicBotWorker } from './BasicBotWorker';
import { RustBotWorker } from '../players/RustBotWorker';
import { LiveMatch } from '../worker/LiveMatch/LiveMatch';
import { encodeTenhou6 } from '../../../Common/replay/encode';
import { parseTenhou6 } from '../../../Common/replay/parse';

describe('AI match with the real game engine', () => {
  let redis: RedisClientMock;
  let match: BotMatch;
  let updates: AiMatchUpdate[];
  const replayCompleted = vi.fn();

  beforeEach(async () => {
    vi.useFakeTimers();
    replayCompleted.mockReset();
    redis = new RedisClientMock();
    match = new BotMatch(
      redis,
      'test-ai-game',
      { human: 1, lobbyId: 0, players: [1, -1, -2, -3] },
      { seed: 'rust-bot-practice-2026', onReplayCompleted: replayCompleted }
    );
    updates = [];
    await redis.set(playerInGame(1), match.gameId);
    await redis.set(aiGameInfo(match.gameId), match.info);
    await redis.subscribe<AiMatchUpdate>(aiGameEgress(match.gameId), (update) =>
      updates.push(update)
    );
    await match.connect();
  });

  afterEach(async () => {
    await match.close();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  const ready = (connectionId = 'human') => ({ type: 'ready' as const, player: 1, connectionId });
  function lastRequest() {
    const update = [...updates]
      .reverse()
      .find((value) => value.type === 'action' && value.action.requestId !== undefined);
    if (update?.type !== 'action' || update.action.requestId === undefined)
      throw new Error('No request');
    return update.action as EgressActionRequiringResponse & { requestId: number };
  }
  async function respond(reaction: PlayerIngressReaction) {
    await match.receive({
      type: 'reaction',
      player: 1,
      requestId: lastRequest().requestId,
      reaction,
    });
    await waitForHumanDecision();
  }
  async function waitForHumanDecision() {
    for (let step = 0; step < 100; step++) {
      if (updates.some((update) => update.type === 'ended')) return;
      const snapshot = [...updates].reverse().find((update) => update.type === 'snapshot');
      if (snapshot?.type === 'snapshot' && snapshot.snapshot.timing?.clocks[1]) return;
      await vi.advanceTimersToNextTimerAsync();
    }
    throw new Error('Bots did not finish their decisions');
  }

  it('creates three bots, deals four hands, and waits for the human before bots take turns', async () => {
    const spy = vi.spyOn(RustBotWorker.prototype, 'react');
    const basic = vi.spyOn(BasicBotWorker.prototype, 'react');
    await match.receive(ready());
    expect(match.bots).toHaveLength(3);
    expect(match.bots.every((bot) => bot instanceof RustBotWorker)).toBe(true);
    expect(match.engine.state.roundState.hands[1]).toHaveLength(14);
    expect(match.engine.state.roundState.hands[-1]).toHaveLength(13);
    expect(match.engine.state.roundState.discards).toEqual({});
    const request = lastRequest();
    expect(request.type).toBe('egress_tileTaken');
    if (request.type !== 'egress_tileTaken') throw new Error('Expected draw');
    const command = {
      type: 'reaction' as const,
      player: 1,
      requestId: request.requestId,
      reaction: { type: 'discardTile' as const, player: 1, tile: request.status.takenTile },
    };
    await match.receive(command);
    expect(match.engine.state.roundState.discards[-1]).toBeUndefined();
    await waitForHumanDecision();
    expect(match.engine.state.roundState.discards[-1]).toHaveLength(1);
    expect(match.engine.state.roundState.discards[-2]).toHaveLength(1);
    const before = serialize();
    await match.receive(command);
    expect(serialize()).toBe(before);
    for (const id of [-1, -2, -3]) {
      const draw = spy.mock.calls.find(
        ([action]) => action.type === 'egress_tileTaken' && action.player === id
      )?.[0];
      if (draw?.type !== 'egress_tileTaken') throw new Error('Bot did not draw');
      expect(match.engine.state.roundState.discards[id]).toHaveLength(1);
    }
    expect(lastRequest().type).toBe('egress_tileTaken');
    expect(basic).not.toHaveBeenCalled();
    const table = spy.mock.calls.find(([action]) => action.type === 'egress_tileTaken')?.[1];
    expect(table).toBeDefined();
    expect(table).not.toHaveProperty('hands');
    expect(table).not.toHaveProperty('wall');
    expect(table).not.toHaveProperty('deadWall');
  });

  function serialize() {
    return JSON.stringify(match.engine.state);
  }

  it('still supports basic replacement participants independently of AI practice', async () => {
    const replacement = new LiveMatch(redis, 'basic-replacement', match.info, {
      bots: [-1, -2, -3].map((id) => new BasicBotWorker(id)),
      seed: 'basic-replacement-2026',
    });
    const spy = vi.spyOn(BasicBotWorker.prototype, 'react');
    let request: (EgressActionRequiringResponse & { requestId: number }) | undefined;
    await redis.subscribe<AiMatchUpdate>(aiGameEgress(replacement.gameId), (update) => {
      if (update.type === 'action' && update.action.requestId)
        request = update.action as EgressActionRequiringResponse & { requestId: number };
    });
    await replacement.connect();
    try {
      await replacement.receive(ready());
      if (request?.type !== 'egress_tileTaken') throw new Error('Expected human draw');
      await replacement.receive({
        type: 'reaction',
        player: 1,
        requestId: request.requestId,
        reaction: { type: 'discardTile', player: 1, tile: request.status.takenTile },
      });
      await vi.advanceTimersByTimeAsync(6000);
      const draw = spy.mock.calls.find(([action]) => action.type === 'egress_tileTaken')?.[0];
      if (draw?.type !== 'egress_tileTaken') throw new Error('Expected basic bot draw');
      expect(replacement.engine.state.roundState.discards[draw.player]).toEqual([
        draw.status.takenTile,
      ]);
    } finally {
      await replacement.close();
    }
  });

  it('finishes a round with real AI decisions and starts a fresh round after all four confirm', async () => {
    await match.receive(ready());
    for (let index = 0; index < 400; index++) {
      const request = lastRequest();
      if (request.type === 'egress_endOfRoundConfirmation') break;
      if (request.type === 'egress_tileTaken') {
        await respond({ type: 'discardTile', player: 1, tile: request.status.takenTile });
      } else await respond({ type: 'pass', player: 1 });
    }
    expect(lastRequest().type).toBe('egress_endOfRoundConfirmation');
    const scores = { ...match.engine.state.scores };
    await respond({ type: 'confirm', player: 1 });
    expect(match.engine.state.scores).toEqual(scores);
    expect(match.engine.state.roundState.deadWall).toHaveLength(14);
    const all = [
      match.engine.state.roundState.wall,
      match.engine.state.roundState.deadWall,
      ...Object.values(match.engine.state.roundState.hands),
      ...Object.values(match.engine.state.roundState.discards),
    ].flat();
    expect(all).toHaveLength(136);
    expect(new Set(all).size).toBe(136);
  });

  it('rejects another person, another actor, stale requests, and tiles outside the hand', async () => {
    await match.receive(ready());
    const requestId = lastRequest().requestId;
    const before = serialize();
    for (const command of [
      { player: 2, requestId, reaction: { type: 'discardTile' as const, player: 2, tile: 999 } },
      { player: 1, requestId, reaction: { type: 'discardTile' as const, player: -1, tile: 999 } },
      {
        player: 1,
        requestId: -1,
        reaction: { type: 'discardTile' as const, player: 1, tile: 999 },
      },
      { player: 1, requestId, reaction: { type: 'discardTile' as const, player: 1, tile: 999 } },
    ])
      await match.receive({ type: 'reaction', ...command });
    expect(serialize()).toBe(before);
  });

  it('plays a seeded AI session to completion and releases its human reservation', async () => {
    await match.receive(ready());
    for (
      let index = 0;
      index < 3000 && !updates.some((update) => update.type === 'ended');
      index++
    ) {
      const request = lastRequest();
      if (request.type === 'egress_endOfRoundConfirmation')
        await respond({ type: 'confirm', player: 1 });
      else if (request.type === 'egress_tileTaken')
        await respond({ type: 'discardTile', player: 1, tile: request.status.takenTile });
      else await respond({ type: 'pass', player: 1 });
    }
    expect(updates.some((update) => update.type === 'ended')).toBe(true);
    expect(
      updates.some(
        (update) => update.type === 'action' && update.action.type === 'egress_finalDataReady'
      )
    ).toBe(true);
    expect(
      updates.filter(
        (update) => update.type === 'action' && update.action.type === 'egress_handReady'
      ).length
    ).toBeGreaterThan(1);
    expect(await redis.get(playerInGame(1), null)).toBeNull();
    expect(replayCompleted).toHaveBeenCalledOnce();
    const replay = replayCompleted.mock.calls[0][0];
    expect(parseTenhou6(encodeTenhou6(replay))).toEqual(replay);
  });

  it('preserves reconnect clocks, expires after 30 seconds and allows a fresh AI match', async () => {
    await match.receive(ready());
    await match.receive(ready('second-tab'));
    const clock = [...updates].reverse().find((update) => update.type === 'snapshot');
    await match.receive({ type: 'disconnected', player: 1, connectionId: 'human' });
    await vi.advanceTimersByTimeAsync(10_000);
    expect(updates.some((update) => update.type === 'ended')).toBe(false);
    await match.receive({ type: 'disconnected', player: 1, connectionId: 'second-tab' });
    await vi.advanceTimersByTimeAsync(10_000);
    expect(updates.some((update) => update.type === 'ended')).toBe(false);
    await match.receive(ready('reconnected'));
    const resumed = [...updates].reverse().find((update) => update.type === 'snapshot');
    if (clock?.type !== 'snapshot' || resumed?.type !== 'snapshot')
      throw new Error('Expected snapshots');
    expect(resumed.snapshot.timing?.clocks[1]).toEqual(clock.snapshot.timing?.clocks[1]);
    expect(updates.some((update) => update.type === 'ended')).toBe(false);
    await match.receive({ type: 'disconnected', player: 1, connectionId: 'reconnected' });
    await vi.advanceTimersByTimeAsync(29_999);
    expect(updates.some((update) => update.type === 'ended')).toBe(false);
    expect(await redis.get(playerInGame(1), null)).toBe(match.gameId);
    await vi.advanceTimersByTimeAsync(1);
    expect(updates.filter((update) => update.type === 'ended')).toEqual([{ type: 'ended' }]);
    expect(replayCompleted).not.toHaveBeenCalled();
    expect(await redis.get(playerInGame(1), null)).toBeNull();
    expect(await redis.get(aiGameInfo(match.gameId), null)).toBeNull();
    expect(await redis.get(gameData(match.gameId), null)).toBeNull();
    const count = updates.length;
    await vi.advanceTimersByTimeAsync(60_000);
    expect(updates).toHaveLength(count);

    const announcements: LobbyEventEgressMatchReady[] = [];
    await redis.subscribe<LobbyEventsEgressType>(lobbyEventsEgress(), (event) => {
      if (event.type === 'egress_lobbyMatchReady') announcements.push(event);
    });
    let replacement: BotMatch | undefined;
    const connect = BotMatch.prototype.connect;
    vi.spyOn(BotMatch.prototype, 'connect').mockImplementation(async function (this: BotMatch) {
      replacement = this;
      await connect.call(this);
    });
    try {
      await createBotMatch(redis, 1, 0);
      expect(announcements).toHaveLength(1);
      expect(announcements[0]).toMatchObject({ withAi: true, lobbyId: 0 });
      expect(announcements[0].gameId).not.toBe(match.gameId);
      expect(await redis.get(playerInGame(1))).toBe(announcements[0].gameId);
      expect(replacement!.gameId).toBe(announcements[0].gameId);
      await replacement!.receive(ready('new-match'));
      expect(JSON.parse(await redis.get<string>(gameData(replacement!.gameId))).players).toContain(
        1
      );
    } finally {
      await replacement?.close();
    }
  });

  it('starts the absence deadline only after the last tab leaves and ignores duplicate disconnects', async () => {
    await match.receive(ready());
    await match.receive(ready('second-tab'));
    await match.receive({ type: 'disconnected', player: 1, connectionId: 'human' });
    await vi.advanceTimersByTimeAsync(31_000);
    expect(updates.some((update) => update.type === 'ended')).toBe(false);

    await match.receive({ type: 'disconnected', player: 1, connectionId: 'second-tab' });
    await vi.advanceTimersByTimeAsync(20_000);
    for (const connectionId of ['human', 'second-tab', 'unknown'])
      await match.receive({ type: 'disconnected', player: 1, connectionId });
    await vi.advanceTimersByTimeAsync(9999);
    expect(updates.some((update) => update.type === 'ended')).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(updates.filter((update) => update.type === 'ended')).toEqual([{ type: 'ended' }]);
    expect(await redis.get(playerInGame(1), null)).toBeNull();
  });

  it('cancels the absence deadline on the reconnect handshake and gives a later departure 30 seconds', async () => {
    await match.receive(ready());
    await match.receive({ type: 'disconnected', player: 1, connectionId: 'human' });
    await vi.advanceTimersByTimeAsync(29_999);
    await match.receive({ type: 'connected', player: 1, connectionId: 'returning' });
    await vi.advanceTimersByTimeAsync(10_001);
    expect(updates.some((update) => update.type === 'ended')).toBe(false);

    await match.receive({ type: 'disconnected', player: 1, connectionId: 'returning' });
    await vi.advanceTimersByTimeAsync(29_999);
    expect(updates.some((update) => update.type === 'ended')).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(updates.filter((update) => update.type === 'ended')).toEqual([{ type: 'ended' }]);
  });
});
