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
import { LiveMatch } from './LiveMatch';
import { RedisClientMock } from '../../util/RedisClient';
import { liveGameEgress, type LiveMatchUpdate } from '../../util/redisSchema';
import { BasicBotWorker } from '../../mocked_worker/BasicBotWorker';
import { rulesets } from '../../rulesets/Rulesets';
import { makeScenario } from '../../tests/multiplayerScenarios';

const matches: LiveMatch[] = [];
beforeEach(() => vi.useFakeTimers());
afterEach(async () => {
  for (const match of matches.splice(0)) await match.close();
  vi.useRealTimers();
  vi.restoreAllMocks();
});
async function fixture({ players = [1, -1, -2, -3], challenge = true } = {}) {
  const redis = new RedisClientMock();
  const settle = vi.fn(
    async (payload: { playerScore: number; targetScore: number; forfeited: boolean }) => ({
      id: 'challenge',
      characterId: 'female7',
      won: !payload.forfeited && payload.playerScore > payload.targetScore,
      awardedGems: !payload.forfeited && payload.playerScore > payload.targetScore ? 0 : 5,
    })
  );
  const ranked = vi.fn().mockResolvedValue([]);
  const archive = vi.fn();
  const match = new LiveMatch(
    redis,
    'challenge-match',
    {
      players,
      human: 1,
      lobbyId: 0,
      characterChallenge: challenge
        ? { id: 'challenge', characterId: 'female7', targetPlayer: -1 }
        : undefined,
    },
    {
      bots: [-1, -2, -3].map((id) => new BasicBotWorker(id)),
      onChallengeCompleted: settle,
      onRankedCompleted: ranked,
      onReplayCompleted: archive,
      seed: 'challenge',
    }
  );
  const updates: LiveMatchUpdate[] = [];
  let requestId = 0;
  await redis.subscribe<LiveMatchUpdate>(liveGameEgress(match.gameId), (update) => {
    updates.push(update);
    if (update.type === 'action' && update.player === 1 && update.action.requestId)
      requestId = update.action.requestId;
  });
  matches.push(match);
  await match.connect();
  return {
    match,
    updates,
    settle,
    ranked,
    archive,
    react: (reaction: PlayerIngressReaction) =>
      match.receive({ type: 'reaction', player: 1, requestId, reaction }),
    snapshot: () => updates.filter((item) => item.type === 'snapshot').at(-1)!.snapshot,
  };
}

it('settles the actual target score without ranking, saving or linking a replay', async () => {
  const { match, settle, ranked, archive, updates } = await fixture();
  expect(match.engine.state.ruleset).toEqual({ ...rulesets.get('Tenhou')!, tonpuusen: true });
  match.engine.state.currentRound = 12;
  match.engine.state.scores = { 1: 30000, '-1': 25000, '-2': 35000, '-3': 10000 };
  await match.receive({ type: 'ready', player: 1, connectionId: 'tab' });
  expect(settle).toHaveBeenCalledWith({
    challengeId: 'challenge',
    personId: 1,
    matchId: 'challenge-match',
    playerScore: 30000,
    targetScore: 25000,
    forfeited: false,
  });
  expect(ranked).not.toHaveBeenCalled();
  expect(archive).not.toHaveBeenCalled();
  expect(updates.at(-1)).not.toHaveProperty('result.replayLink');
  expect(updates.at(-1)).toMatchObject({
    type: 'ended',
    result: { characterChallenge: { won: true, awardedGems: 0 } },
  });
});

it('still archives ordinary practice and returns its replay link', async () => {
  const { match, settle, ranked, archive, updates, react } = await fixture({ challenge: false });
  const next = match.engine.nextRound.bind(match.engine);
  match.engine.nextRound = () => next(makeScenario('tsumo', match.engine.state));
  await match.receive({ type: 'ready', player: 1, connectionId: 'tab' });
  match.engine.state.sessionFinished = true;
  await react({ type: 'declareTsumo', player: 1 });
  await react({ type: 'confirm', player: 1 });
  await vi.advanceTimersByTimeAsync(2000); // Allow all three bots to confirm the result.
  expect(settle).not.toHaveBeenCalled();
  expect(archive).toHaveBeenCalledOnce();
  expect(ranked).toHaveBeenCalledWith(expect.objectContaining({ practice: true }));
  expect(updates.at(-1)).toMatchObject({
    type: 'ended',
    result: { replayLink: expect.stringContaining(match.gameId) },
  });
});

it('freezes bot play for a disconnected human and resumes the same session within ten minutes', async () => {
  const { match, settle } = await fixture({ players: [-2, 1, -1, -3] });
  await match.receive({ type: 'ready', player: 1, connectionId: 'tab' });
  await match.receive({ type: 'disconnected', player: 1, connectionId: 'tab' });
  const state = JSON.stringify(match.engine.state);
  await vi.advanceTimersByTimeAsync(9 * 60_000);
  expect(JSON.stringify(match.engine.state)).toBe(state);
  expect(settle).not.toHaveBeenCalled();
  await match.receive({ type: 'connected', player: 1, connectionId: 'new-tab' });
  await vi.advanceTimersByTimeAsync(2500);
  expect(JSON.stringify(match.engine.state)).not.toBe(state);
  expect(settle).not.toHaveBeenCalled();
});

it('preserves the remaining human decision time on reconnection', async () => {
  const { match, snapshot } = await fixture();
  await match.receive({ type: 'ready', player: 1, connectionId: 'tab' });
  const clock = snapshot().timing!.clocks[1];
  await vi.advanceTimersByTimeAsync(1000);
  await match.receive({ type: 'disconnected', player: 1, connectionId: 'tab' });
  await vi.advanceTimersByTimeAsync(9 * 60_000);
  await match.receive({ type: 'connected', player: 1, connectionId: 'new-tab' });
  expect(snapshot().timing!.clocks[1].expiresAt).toBe(clock.expiresAt + 9 * 60_000);
});

it('forfeits after the full ten-minute grace, with one consolation reward', async () => {
  const { match, settle, ranked, updates } = await fixture();
  await match.receive({ type: 'ready', player: 1, connectionId: 'tab' });
  await match.receive({ type: 'disconnected', player: 1, connectionId: 'tab' });
  await vi.advanceTimersByTimeAsync(599999);
  expect(settle).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1);
  expect(settle).toHaveBeenCalledOnce();
  expect(settle.mock.calls[0][0]).toMatchObject({ forfeited: true });
  expect(updates.at(-1)).toMatchObject({
    type: 'ended',
    result: { characterChallenge: { won: false, awardedGems: 5 } },
  });
  expect(ranked).not.toHaveBeenCalled();
  await match.receive({ type: 'connected', player: 1, connectionId: 'too-late' });
  expect(settle).toHaveBeenCalledOnce();
});

it('explicit forfeiture immediately settles a loss, while another connected tab prevents a disconnect pause', async () => {
  const { match, settle, snapshot } = await fixture();
  await match.receive({ type: 'ready', player: 1, connectionId: 'tab' });
  await match.receive({ type: 'connected', player: 1, connectionId: 'other-tab' });
  const clock = snapshot().timing!.clocks[1];
  await match.receive({ type: 'disconnected', player: 1, connectionId: 'tab' });
  await vi.advanceTimersByTimeAsync(1000);
  await match.receive({ type: 'connected', player: 1, connectionId: 'other-tab' });
  expect(snapshot().timing!.clocks[1]).toEqual(clock);
  await match.receive({ type: 'leaveChallenge', player: 1 });
  expect(settle).toHaveBeenCalledOnce();
  expect(settle.mock.calls[0][0]).toMatchObject({ forfeited: true });
});
