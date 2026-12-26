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
  gameData,
  liveGameInfo,
  liveGameEgress,
  playerInGame,
  type LiveMatchUpdate,
} from '../../util/redisSchema';
import type { BotWorker } from '../../players/BotWorker';
import { guestIdBoundary } from '../../../../Common/guests';

const matches: LiveMatch[] = [];
beforeEach(() => vi.useFakeTimers());
afterEach(async () => {
  for (const match of matches.splice(0)) await match.close();
  vi.useRealTimers();
  vi.restoreAllMocks();
});
async function fixture({
  count = 3,
  guest = false,
  friendly = true,
  longClock = false,
  botDealer = false,
} = {}) {
  const redis = new RedisClientMock();
  const humans = Array.from({ length: 4 - count }, (_, index) =>
    guest ? guestIdBoundary - index - 1 : index + 1
  );
  const bots: BotWorker[] = [-1, -2, -3].slice(0, count).map((playerId) => ({
    playerId,
    responseDelayMs: { min: 5000, max: 5000 },
    connect() {},
    disconnect: vi.fn(),
    react(action) {
      if (action.type === 'egress_tileTaken' && action.player === playerId)
        return { type: 'discardTile', player: playerId, tile: action.status.takenTile };
      if (action.type === 'egress_tileDiscarded') return { type: 'pass', player: playerId };
      if (action.type === 'egress_endOfRoundConfirmation')
        return { type: 'confirm', player: playerId };
      return undefined;
    },
  }));
  const players = [...humans, ...bots.map((bot) => bot.playerId)];
  if (botDealer) players.unshift(players.pop()!);
  const archive = vi.fn(),
    record = vi.fn().mockResolvedValue([]),
    updates: LiveMatchUpdate[] = [];
  const match = new LiveMatch(
    redis,
    'friendly-disconnect',
    { friendly, lobbyId: 0, players, botPlayers: bots.map((bot) => bot.playerId) },
    {
      bots,
      seed: 'friendly-disconnect',
      onReplayCompleted: archive,
      onRankedCompleted: record,
      ...(longClock ? { timing: { turnMs: 300000, reserveMs: 0, roundResultsMs: 300000 } } : {}),
    }
  );
  matches.push(match);
  await redis.set(liveGameInfo(match.gameId), match.info);
  await redis.set(gameData(match.gameId), 'saved');
  for (const human of humans) await redis.set(playerInGame(human), match.gameId);
  await redis.subscribe<LiveMatchUpdate>(liveGameEgress(match.gameId), (update) => {
    updates.push(update);
  });
  await match.connect();
  const start = async () => {
    for (const human of humans)
      await match.receive({ type: 'ready', player: human, connectionId: String(human) });
  };
  const disconnect = async () => {
    for (const human of humans)
      await match.receive({ type: 'disconnected', player: human, connectionId: String(human) });
  };
  return { match, redis, humans, bots, updates, archive, record, start, disconnect };
}

it.each([0, 1, 2, 3])(
  'drops an unfinished friendly game with %i bots exactly one minute after the last human disconnects',
  async (count) => {
    const { match, redis, humans, bots, updates, archive, record, start, disconnect } =
      await fixture({ count });
    await start();
    await disconnect();
    const state = JSON.stringify(match.engine.state);
    await vi.advanceTimersByTimeAsync(59999);
    expect(JSON.stringify(match.engine.state)).toBe(state);
    expect(await redis.get(liveGameInfo(match.gameId), null)).not.toBeNull();
    expect(updates.some((update) => update.type === 'ended')).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(updates.at(-1)).toEqual({ type: 'ended' });
    expect(await redis.get(liveGameInfo(match.gameId), null)).toBeNull();
    expect(await redis.get(gameData(match.gameId), null)).toBeNull();
    for (const human of humans) expect(await redis.get(playerInGame(human), null)).toBeNull();
    bots.forEach((bot) => expect(bot.disconnect).toHaveBeenCalledOnce());
    expect(archive).not.toHaveBeenCalled();
    expect(record).not.toHaveBeenCalled();
    const stopped = updates.length;
    await vi.advanceTimersByTimeAsync(60000);
    await match.receive({ type: 'connected', player: humans[0], connectionId: 'too-late' });
    expect(updates).toHaveLength(stopped);
  }
);

it('counts temporary guests as humans and drops their abandoned friendly game', async () => {
  const { match, redis, humans, start, disconnect } = await fixture({ guest: true });
  await start();
  await disconnect();
  await vi.advanceTimersByTimeAsync(60000);
  expect(await redis.get(playerInGame(humans[0]), null)).toBeNull();
  expect(await redis.get(liveGameInfo(match.gameId), null)).toBeNull();
});

it('counts other humans and multiple tabs, and restarts the full grace after a reconnect', async () => {
  const { match, redis, start } = await fixture({ count: 2, longClock: true });
  await start();
  await match.receive({ type: 'connected', player: 1, connectionId: 'other-tab' });
  await match.receive({ type: 'disconnected', player: 1, connectionId: '1' });
  await match.receive({ type: 'disconnected', player: 2, connectionId: '2' });
  await vi.advanceTimersByTimeAsync(61000);
  expect(await redis.get(liveGameInfo(match.gameId), null)).not.toBeNull();
  await match.receive({ type: 'disconnected', player: 1, connectionId: 'other-tab' });
  await vi.advanceTimersByTimeAsync(59999);
  await match.receive({ type: 'connected', player: 2, connectionId: 'returned' });
  await vi.advanceTimersByTimeAsync(60001);
  expect(await redis.get(liveGameInfo(match.gameId), null)).not.toBeNull();
  await match.receive({ type: 'disconnected', player: 2, connectionId: 'returned' });
  await vi.advanceTimersByTimeAsync(30000);
  await match.receive({ type: 'disconnected', player: 2, connectionId: 'returned' });
  await vi.advanceTimersByTimeAsync(29999);
  expect(await redis.get(liveGameInfo(match.gameId), null)).not.toBeNull();
  await vi.advanceTimersByTimeAsync(1);
  expect(await redis.get(liveGameInfo(match.gameId), null)).toBeNull();
});

it('preserves the human decision clock when a friendly game resumes', async () => {
  const { match, updates, start, disconnect } = await fixture();
  await start();
  const before = updates.filter((u) => u.type === 'snapshot').at(-1)!;
  if (before.type !== 'snapshot') throw new Error('Expected initial snapshot');
  const deadline = before.snapshot.timing!.clocks[1].expiresAt;
  await disconnect();
  await vi.advanceTimersByTimeAsync(59000);
  await match.receive({ type: 'connected', player: 1, connectionId: 'returned' });
  const after = updates.filter((u) => u.type === 'snapshot').at(-1)!;
  expect(after.type === 'snapshot' && after.snapshot.timing!.clocks[1].expiresAt).toBe(
    deadline + 59000
  );
});

it('pauses pending bot play and resumes it when a human returns', async () => {
  const { match, start, disconnect } = await fixture({ botDealer: true });
  await start();
  await disconnect();
  const before = JSON.stringify(match.engine.state);
  await vi.advanceTimersByTimeAsync(59000);
  expect(JSON.stringify(match.engine.state)).toBe(before);
  await match.receive({ type: 'connected', player: 1, connectionId: 'returned' });
  await vi.advanceTimersByTimeAsync(5000);
  expect(JSON.stringify(match.engine.state)).not.toBe(before);
});

it('keeps the greeting while any human is connected and expires empty greetings after one minute', async () => {
  const { match, redis } = await fixture();
  await vi.advanceTimersByTimeAsync(59999);
  await match.receive({ type: 'connected', player: 1, connectionId: 'tab' });
  await vi.advanceTimersByTimeAsync(120000);
  expect(await redis.get(liveGameInfo(match.gameId), null)).not.toBeNull();
  await match.receive({ type: 'disconnected', player: 1, connectionId: 'tab' });
  await vi.advanceTimersByTimeAsync(59999);
  expect(await redis.get(liveGameInfo(match.gameId), null)).not.toBeNull();
  await vi.advanceTimersByTimeAsync(1);
  expect(await redis.get(liveGameInfo(match.gameId), null)).toBeNull();
});

it('drops a friendly game whose humans never connect after launch', async () => {
  const { match, redis } = await fixture();
  await vi.advanceTimersByTimeAsync(59999);
  expect(await redis.get(liveGameInfo(match.gameId), null)).not.toBeNull();
  await vi.advanceTimersByTimeAsync(1);
  expect(await redis.get(liveGameInfo(match.gameId), null)).toBeNull();
});

it('leaves the ranked multiplayer disconnect policy unchanged', async () => {
  const { match, redis, start, disconnect } = await fixture({
    count: 0,
    friendly: false,
    longClock: true,
  });
  await start();
  await disconnect();
  await vi.advanceTimersByTimeAsync(61000);
  expect(await redis.get(liveGameInfo(match.gameId), null)).not.toBeNull();
});
