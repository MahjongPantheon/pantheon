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

import { rankDiscards, efficiency, hasOpenYakuRoute, type PlayerView } from './strategy';
import { notationToId } from '../util/notationToId';
import { LiveMatch } from '../worker/LiveMatch/LiveMatch';
import { RedisClientMock } from '../util/RedisClient';
import { aiGameEgress, type AiMatchUpdate } from '../util/redisSchema';
import { ThoughtfulPlayer } from './ThoughtfulPlayer';
import { WallGenerator } from '../util/random';
import { vi } from 'vitest';
import { encodeTenhou6 } from '../../../Common/replay/encode';
import { parseTenhou6 } from '../../../Common/replay/parse';
import { replayFrame } from '../../../Common/replay/model';

const view = (notation: string): PlayerView => ({
  hand: notationToId(notation),
  melds: [],
  visible: [],
  seat: 0,
  round: 0,
  riichi: false,
});
it('prioritizes shanten, counts available improving tiles, and keeps physical tile identities', () => {
  const state = view('123456m123p123s12z');
  const ranked = rankDiscards(state);
  expect(ranked[0].shanten).toBe(0);
  expect([108, 112]).toContain(ranked[0].tile);
  expect(ranked[0].ukeire).toBe(3);
  expect(efficiency(notationToId('123456m123p123s1z'), [], [109, 110]).ukeire).toBe(1);
});
it('does not open a hand without a yaku route', () => {
  const state = view('123m456p789s1122z');
  const chi: Meld = { type: 'chi', tileIds: [0, 4, 8], takenId: 0, takenFrom: 4 };
  expect(hasOpenYakuRoute(state, chi, state.hand)).toBe(false);
  expect(
    hasOpenYakuRoute(
      state,
      { type: 'pon', tileIds: [124, 125, 126], takenId: 126, takenFrom: 4 },
      state.hand
    )
  ).toBe(true);
});
it('repeats a seeded wall and preserves all 136 physical tiles', () => {
  const first = new WallGenerator('four-player').next().wall;
  expect(first).toEqual(new WallGenerator('four-player').next().wall);
  expect(first).not.toEqual(new WallGenerator('other').next().wall);
  expect(new Set(first).size).toBe(136);
});
it.each([0, 12])(
  'four thoughtful participants complete a scored session in lobby %i',
  async (lobbyId) => {
    const redis = new RedisClientMock();
    const completed = vi.fn();
    const replayCompleted = vi.fn();
    const match = new LiveMatch(
      redis,
      'thoughtful-session',
      { players: [1, 2, 3, 4], lobbyId },
      { seed: 'multiplayer-2026', onCompleted: completed, onReplayCompleted: replayCompleted }
    );
    const players = new Map([1, 2, 3, 4].map((id) => [id, new ThoughtfulPlayer(id)]));
    const pending = new Map<number, EgressActionRequiringResponse & { requestId: number }>();
    const outcomes: Round[] = [];
    let ended = false;
    await redis.subscribe<AiMatchUpdate>(aiGameEgress(match.gameId), (update) => {
      if (update.type === 'ended') ended = true;
      if (update.type === 'snapshot') players.get(update.player!)!.snapshot(update.snapshot);
      if (update.type === 'action') {
        if (update.action.type === 'egress_endOfRoundConfirmation' && update.action.sessionEnded)
          expect(replayCompleted).toHaveBeenCalledOnce();
        if (update.action.requestId)
          pending.set(
            update.player!,
            update.action as EgressActionRequiringResponse & { requestId: number }
          );
        if (update.action.type === 'egress_endOfRoundConfirmation' && update.player === 1)
          outcomes.push(update.action.status);
      }
    });
    await match.connect();
    try {
      for (const id of players.keys())
        await match.receive({ type: 'ready', player: id, connectionId: String(id) });
      for (let move = 0; move < 10000; move++) {
        if (ended) break;
        const next = pending.entries().next().value;
        expect(next, `No pending request at move ${move}`).toBeDefined();
        const [id, action] = next!;
        pending.delete(id);
        // snapshot is authoritative; chooseReaction adds no transport or engine dependency.
        const { chooseReaction } = await import('./strategy');
        const reaction = chooseReaction(id, players.get(id)!.view, action);
        await match.receive({
          type: 'reaction',
          player: id,
          requestId: action.requestId,
          reaction,
        });
      }
      expect(ended).toBe(true);
      expect(replayCompleted).toHaveBeenCalledOnce();
      const replay = replayCompleted.mock.calls[0][0];
      const file = encodeTenhou6(replay);
      expect(parseTenhou6(file)).toEqual(replay);
      delete file.pantheon;
      const portable = parseTenhou6(file);
      expect(portable.scores).toEqual(replay.scores);
      for (const round of replay.rounds) {
        expect(new Set([...round.wall, ...round.deadWall]).size).toBe(136);
        const frame = replayFrame(replay, round, round.events.length);
        for (const [id, hand] of Object.entries(round.result.revealedHands ?? {}))
          expect(
            [
              ...frame.hands[
                replay.players.findIndex((player: { id: number }) => player.id === Number(id))
              ],
            ].sort((a, b) => a - b)
          ).toEqual([...(hand as RoundHandReveal).hand].sort((a, b) => a - b));
      }
      expect(completed).toHaveBeenCalledTimes(lobbyId ? 1 : 0);
      if (lobbyId) {
        const archived = completed.mock.calls[0][0];
        expect(archived.rounds).toHaveLength(outcomes.length);
        const history = JSON.parse(archived.history);
        expect(history.version).toBe(1);
        expect(history.entries.some((entry: { state?: unknown }) => entry.state)).toBe(true);
        expect(
          history.entries.some(
            (entry: { reaction?: { type: string } }) => entry.reaction?.type === 'discardTile'
          )
        ).toBe(true);
        expect(archived.rounds.at(-1).scoresAfter).toEqual(match.engine.state.scores);
      }
      expect(outcomes.length).toBeGreaterThanOrEqual(8);
      expect(outcomes.some((outcome) => outcome.type === 'ron' || outcome.type === 'tsumo')).toBe(
        true
      );
      for (const outcome of outcomes) {
        if (outcome.type === 'ron')
          for (const win of outcome.wins) expect(Object.keys(win.yaku).length).toBeGreaterThan(0);
        if (outcome.type === 'tsumo') expect(Object.keys(outcome.yaku).length).toBeGreaterThan(0);
      }
      expect(
        Object.values(match.engine.state.scores).reduce((a, b) => a + b, 0) +
          match.engine.state.riichiCount * 1000
      ).toBe(100000);
    } finally {
      await match.close();
    }
  }
);

it('keeps the all-simples yaku route when an open hand draws an honor', () => {
  const state = view('234m456p678s11z');
  state.melds = [{ type: 'chi', tileIds: [4, 8, 12], takenId: 12, takenFrom: 4 }];
  // Use a legal 11-tile concealed portion with one freshly drawn terminal.
  state.hand = notationToId('234m456p678s55p');
  const honor = 108;
  state.hand[state.hand.length - 1] = honor;
  expect(rankDiscards(state)[0].tile).toBe(honor);
});
