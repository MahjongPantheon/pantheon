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
import {
  liveGameEgress,
  liveGameInfo,
  playerInGame,
  type LiveMatchInfo,
  type LiveMatchUpdate,
} from '../../util/redisSchema';
import type { BotWorker } from '../../players/BotWorker';

it.each(['greeting', 'own turn', 'bot turn'])(
  'immediately closes practice during %s and cancels all pending bot work',
  async (phase) => {
    vi.useFakeTimers();
    const redis = new RedisClientMock();
    const updates: LiveMatchUpdate[] = [];
    const bots: BotWorker[] = [-1, -2, -3].map((playerId) => ({
      playerId,
      responseDelayMs: { min: 5000, max: 5000 },
      connect() {},
      disconnect: vi.fn(),
      react(action) {
        if (action.type === 'egress_tileTaken' && action.player === playerId)
          return { type: 'discardTile', player: playerId, tile: action.status.takenTile };
        if (action.type === 'egress_tileDiscarded') return { type: 'pass', player: playerId };
        return undefined;
      },
    }));
    const match = new LiveMatch(
      redis,
      'practice-exit',
      { human: 1, lobbyId: 0, players: [1, -1, -2, -3], botPlayers: [-1, -2, -3] },
      { bots, seed: 'practice-exit' }
    );
    await redis.subscribe<LiveMatchUpdate>(liveGameEgress(match.gameId), (update) => {
      updates.push(update);
    });
    await redis.set(playerInGame(1), match.gameId);
    await redis.set(liveGameInfo(match.gameId), match.info);
    try {
      await match.connect();
      await match.receive({
        type: phase === 'greeting' ? 'connected' : 'ready',
        player: 1,
        connectionId: 'human',
      });
      if (phase === 'bot turn') {
        const request = updates.find(
          (update) => update.type === 'action' && update.action.type === 'egress_tileTaken'
        );
        if (request?.type !== 'action' || request.action.type !== 'egress_tileTaken')
          throw new Error('Expected own draw');
        await match.receive({
          type: 'reaction',
          player: 1,
          requestId: request.action.requestId!,
          reaction: { type: 'discardTile', player: 1, tile: request.action.status.takenTile },
        });
      }
      const before = Date.now();
      await match.receive({ type: 'leaveAi', player: 99 });
      expect(updates.some((update) => update.type === 'ended')).toBe(false);
      await match.receive({ type: 'leaveAi', player: 1 });
      expect(Date.now()).toBe(before);
      expect(updates.at(-1)).toEqual({ type: 'ended' });
      expect(await redis.get(playerInGame(1), '')).toBe('');
      expect(await redis.get(liveGameInfo(match.gameId), null)).toBeNull();
      for (const bot of bots) expect(bot.disconnect).toHaveBeenCalledOnce();
      const stopped = updates.length;
      await vi.advanceTimersByTimeAsync(60_000);
      expect(updates).toHaveLength(stopped);
    } finally {
      await match.close();
      vi.useRealTimers();
    }
  }
);

it.each<LiveMatchInfo>([
  { players: [1, 2, 3, 4], lobbyId: 0 },
  { human: 1, players: [1, -1, -2, -3], lobbyId: 0, tournament: true },
  {
    human: 1,
    players: [1, -1, -2, -3],
    lobbyId: 0,
    characterChallenge: { id: 'challenge', characterId: 'female1', targetPlayer: -1 },
  },
])(
  'does not close a multiplayer, tournament or challenge session through AI exit',
  async (info) => {
    const redis = new RedisClientMock();
    const match = new LiveMatch(redis, 'protected-game', info);
    await match.connect();
    const close = vi.spyOn(match, 'close');
    try {
      await match.receive({ type: 'connected', player: 1, connectionId: 'human' });
      await match.receive({ type: 'leaveAi', player: 1 });
      expect(close).not.toHaveBeenCalled();
    } finally {
      close.mockRestore();
      if (info.characterChallenge) delete info.characterChallenge;
      await match.close();
    }
  }
);

it.each([
  { bots: 3, finishedHand: false, lobbyId: 0, tournament: false, allowed: true },
  { bots: 2, finishedHand: false, lobbyId: 0, tournament: false, allowed: false },
  { bots: 1, finishedHand: false, lobbyId: 0, tournament: false, allowed: false },
  { bots: 0, finishedHand: false, lobbyId: 0, tournament: false, allowed: false },
  { bots: 3, finishedHand: true, lobbyId: 0, tournament: false, allowed: false },
  { bots: 3, finishedHand: false, lobbyId: 10, tournament: false, allowed: false },
  { bots: 3, finishedHand: false, lobbyId: 10, tournament: true, allowed: false },
])(
  'enforces early ranked cancellation: $bots bots, first hand ended $finishedHand, lobby $lobbyId',
  async ({ bots: count, finishedHand, lobbyId, tournament, allowed }) => {
    const redis = new RedisClientMock();
    const workers: BotWorker[] = [2, 3, 4].slice(0, count).map((playerId) => ({
      playerId,
      connect() {},
      disconnect: vi.fn(),
      react() {
        return undefined;
      },
    }));
    const settle = vi.fn();
    const match = new LiveMatch(
      redis,
      'ranked-cancel',
      { players: [1, 2, 3, 4], botPlayers: workers.map((b) => b.playerId), lobbyId, tournament },
      { bots: workers, onRankedCompleted: settle }
    );
    const updates: LiveMatchUpdate[] = [];
    await redis.subscribe<LiveMatchUpdate>(liveGameEgress(match.gameId), (u) => updates.push(u));
    await redis.set(playerInGame(1), match.gameId);
    await match.connect();
    try {
      await match.receive({ type: 'connected', player: 1, connectionId: 'one' });
      if (finishedHand)
        match.engine.requestPlayersEndOfRoundConfirmation(
          { type: 'abortiveDraw', roundIndex: 0, honbaCount: 0, riichi: [], player: 1 },
          []
        );
      await match.receive({ type: 'connected', player: 1, connectionId: 'second' });
      const snapshot = updates.filter((u) => u.type === 'snapshot' && u.player === 1).at(-1);
      expect(snapshot?.type === 'snapshot' && snapshot.snapshot.canCancelMatch).toBe(allowed);
      await match.receive({ type: 'leaveAi', player: 1 });
      expect(updates.some((u) => u.type === 'ended')).toBe(allowed);
      if (allowed) {
        expect(updates.at(-1)).toEqual({ type: 'ended' });
        expect(await redis.get(playerInGame(1), '')).toBe('');
        workers.forEach((bot) => expect(bot.disconnect).toHaveBeenCalledOnce());
      }
      expect(settle).not.toHaveBeenCalled();
    } finally {
      await match.close();
    }
  }
);
