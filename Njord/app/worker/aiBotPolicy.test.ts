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
import type { OnlineRank } from 'tsclients/proto/frey.pb';
import { GameWorker } from './GameWorker';
import { factory } from './GameManager/factory';
import { RedisClientMock } from '../util/RedisClient';
import { aiGameInfo, playerInGame, playerInLobby } from '../util/redisSchema';
import { gameLaunchLease } from '../util/liveGames';
import { BotMatch } from '../mocked_worker/BotMatch';
import { GamingSessions } from '../services/mimir/GamingSessions';
import { CharacterChallenges } from '../services/frey/CharacterChallenges';
import * as adapter from '../players/rustBotAdapter';
import type { BotSnapshot } from '../players/BotWorker';
import { notationToId } from '../util/notationToId';

vi.mock('../players/rustBotAdapter', { spy: true });

class Worker extends GameWorker {
  practice(player: number, challengeId?: string) {
    return this._matchmakingHandlerWithAi(player, 0, challengeId);
  }
}

const matches: BotMatch[] = [];
beforeEach(() => {
  vi.useFakeTimers();
  vi.mocked(adapter.fromNjord).mockClear();
});
afterEach(async () => {
  for (const match of matches.splice(0)) await match.close();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

async function fixture(rank: OnlineRank = 'NOVICE', human = 1) {
  const redis = new RedisClientMock();
  await redis.hSet(playerInLobby(), String(human), 0);
  const ratings = new GamingSessions({});
  const lookup = vi
    .spyOn(ratings, 'getRatings')
    .mockResolvedValue([{ personId: human, rank, rating: 0 }]);
  const challenges = new CharacterChallenges({}, redis);
  vi.spyOn(challenges, 'claim').mockResolvedValue({
    id: 'challenge',
    characterId: 'female7',
    targetPlayer: -1,
  });
  vi.spyOn(challenges, 'heartbeat').mockResolvedValue(undefined);
  const worker = new Worker(
    redis,
    factory,
    undefined,
    undefined,
    ratings,
    undefined,
    undefined,
    challenges
  );
  const connect = BotMatch.prototype.connect;
  vi.spyOn(BotMatch.prototype, 'connect').mockImplementation(async function (this: BotMatch) {
    matches.push(this);
    await connect.call(this);
  });
  return { redis, worker, lookup, human };
}

function policies(match: BotMatch) {
  vi.mocked(adapter.fromNjord).mockClear();
  for (const bot of match.bots) {
    const hand = notationToId('123456m234p2347s7z');
    const snapshot: BotSnapshot = {
      players: match.info.players,
      hand,
      currentRound: 0,
      honbaCount: 0,
      riichiCount: 0,
      tilesRemaining: 60,
      scores: Object.fromEntries(match.info.players.map((id) => [id, 25000])),
      discards: {},
      melds: {},
      riichi: {},
      indicators: [32],
      doraIndicatorTiles: [135],
      rules: { openTanyao: true, redFives: [19, 55, 91], lastRound: 7 },
    };
    bot.react(
      {
        type: 'egress_tileTaken',
        player: bot.playerId,
        status: {
          takenTile: hand.at(-1)!,
          firstTake: false,
          canTsumo: false,
          canAbort: false,
          canAnkan: false,
          canShominkan: false,
          canRiichi: false,
        },
      },
      snapshot
    );
  }
  return vi.mocked(adapter.fromNjord).mock.calls.map((call) => call[3]?.policy);
}

it.each([
  ['NOVICE', 1],
  ['ROOKIE', 1],
  ['ADVANCED', 2],
  ['EXPERT', 2],
  ['MASTER', 2],
  ['GRANDMASTER', 2],
] as const)(
  'uses the %s human rank to choose %i-draw lookahead for all three Eidolons',
  async (rank, lookahead) => {
    const { worker, lookup } = await fixture(rank);
    await worker.practice(1);
    expect(lookup).toHaveBeenCalledExactlyOnceWith([1]);
    expect(policies(matches[0])).toEqual(Array.from({ length: 3 }, () => ({ lookahead })));
  }
);

it('uses one-draw lookahead for guests without requesting a persistent rank', async () => {
  const { worker, lookup, human } = await fixture('NOVICE', -1000001);
  await worker.practice(human);
  expect(lookup).not.toHaveBeenCalled();
  expect(policies(matches[0])).toEqual([{ lookahead: 1 }, { lookahead: 1 }, { lookahead: 1 }]);
});

it('keeps the existing session and its bot policy when a player rejoins after a rank change', async () => {
  const { worker, lookup, redis } = await fixture('ROOKIE');
  await worker.practice(1);
  const match = matches[0];
  lookup.mockResolvedValue([{ personId: 1, rank: 'EXPERT', rating: 1000 }]);
  await worker.practice(1);
  expect(matches).toHaveLength(1);
  expect(await redis.get(playerInGame(1))).toBe(match.gameId);
  expect(lookup).toHaveBeenCalledOnce();
  expect(policies(match)).toEqual([{ lookahead: 1 }, { lookahead: 1 }, { lookahead: 1 }]);
});

it('releases a failed rank lookup reservation so the human can retry AI practice', async () => {
  const { worker, lookup, redis } = await fixture();
  let reserved: string | undefined;
  lookup.mockImplementationOnce(async () => {
    reserved = await redis.get<string>(playerInGame(1));
    expect(await redis.get(gameLaunchLease(reserved))).toBe(reserved);
    throw new Error('Mimir unavailable');
  });
  await expect(worker.practice(1)).rejects.toThrow('Mimir unavailable');
  expect(matches).toHaveLength(0);
  expect(await redis.get(playerInGame(1), null)).toBeNull();
  expect(await redis.get(aiGameInfo(reserved!), null)).toBeNull();
  expect(await redis.get(gameLaunchLease(reserved!), null)).toBeNull();
  await worker.practice(1);
  expect(matches).toHaveLength(1);
  expect(policies(matches[0])).toEqual([{ lookahead: 1 }, { lookahead: 1 }, { lookahead: 1 }]);
});

it('retains the default character-challenge policy without looking up a practice rank', async () => {
  const { worker, lookup } = await fixture();
  await worker.practice(1, 'challenge');
  expect(lookup).not.toHaveBeenCalled();
  expect(policies(matches[0])).toEqual([undefined, undefined, undefined]);
});
