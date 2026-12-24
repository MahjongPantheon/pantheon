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
import { BasicBotWorker } from '../../mocked_worker/BasicBotWorker';
import { RedisClientMock } from '../../util/RedisClient';
import { liveGameEgress, type LiveMatchUpdate } from '../../util/redisSchema';
import { makeScenario } from '../../tests/multiplayerScenarios';
import { SpectatorFeed, SpectatorReader } from '../../services/spectator/SpectatorFeed';

let match: LiveMatch;

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(Math, 'random').mockReturnValue(0);
});
afterEach(async () => {
  await match?.close();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

class WinningBot extends BasicBotWorker {
  override react(action: EgressAction): PlayerIngressReaction | undefined {
    if (action.type === 'egress_tileDiscarded' && action.status.canRon && !action.status.isFuriten)
      return { type: 'declareRon', player: this.playerId };
    return super.react(action);
  }
}

async function setup({
  big = false,
  botWins = false,
  spectator = false,
  final = false,
  turnSticker = false,
} = {}) {
  const redis = new RedisClientMock();
  const random = vi.fn(() => (turnSticker ? 0 : 1));
  const archive = vi.fn();
  match = new LiveMatch(
    redis,
    '00000000-0000-4000-8000-000000000089',
    { players: [1, 2, 3, 4], lobbyId: 0 },
    {
      bots: [new WinningBot(botWins ? 2 : 1)],
      botStickerRandom: random,
      onReplayCompleted: archive,
    }
  );
  const next = match.engine.nextRound.bind(match.engine);
  let opening = true;
  match.engine.nextRound = () => {
    if (opening) {
      opening = false;
      next(makeScenario(big ? 'ron-big' : 'ron-cheap', match.engine.state));
    } else next();
  };
  const updates: LiveMatchUpdate[] = [];
  const requests = new Map<number, EgressActionRequiringResponse & { requestId: number }>();
  await redis.subscribe<LiveMatchUpdate>(liveGameEgress(match.gameId), (update) => {
    updates.push(update);
    if (
      update.type === 'action' &&
      update.action.type === 'egress_endOfRoundConfirmation' &&
      update.action.sessionEnded &&
      !spectator
    )
      expect(archive).toHaveBeenCalledOnce();
    if (update.type === 'action' && update.action.requestId)
      requests.set(
        update.player!,
        update.action as EgressActionRequiringResponse & { requestId: number }
      );
  });
  if (spectator)
    match.setSpectatorFeed(
      new SpectatorFeed(
        redis,
        match.gameId,
        0,
        [1, 2, 3, 4].map((id) => ({ id, name: String(id) })),
        0
      )
    );
  await match.connect();
  const humans = botWins ? [1, 3, 4] : [2, 3, 4];
  for (const player of humans)
    await match.receive({ type: 'ready', player, connectionId: String(player) });
  const react = (player: number, reaction: PlayerIngressReaction) =>
    match.receive({
      type: 'reaction',
      player,
      requestId: requests.get(player)!.requestId,
      reaction,
    });
  const stickers = () =>
    updates.flatMap((update) => (update.type === 'sticker' ? [update.sticker] : []));
  const finish = async () => {
    for (const player of humans) await react(player, { type: 'confirm', player });
    await vi.advanceTimersByTimeAsync(500);
  };
  const declareRon = async () => {
    if (final) match.engine.state.sessionFinished = true;
    random.mockReturnValue(0);
    if (botWins) {
      const request = requests.get(1)!;
      if (request.type !== 'egress_tileTaken') throw new Error('Expected dealer draw');
      await react(1, { type: 'discardTile', player: 1, tile: request.status.takenTile });
      await vi.advanceTimersByTimeAsync(500);
    } else {
      await vi.advanceTimersByTimeAsync(500);
      await react(2, { type: 'declareRon', player: 2 });
    }
  };
  return { redis, random, archive, updates, requests, react, stickers, finish, declareRon };
}

it('broadcasts a turn sticker after the opening deal, records it once, and does not repeat it on reconnect', async () => {
  const game = await setup({ spectator: true, final: true, turnSticker: true });
  const sticker = game.stickers()[0];
  expect(sticker).toMatchObject({ player: 1, stickerId: 'charbot.main-memes.confused-nick-young' });
  const watch = await new SpectatorReader(game.redis).join(match.gameId);
  if (watch.status !== 'watching') throw new Error('Expected spectator table');
  expect(watch.entry.state?.sticker).toEqual(sticker);
  const before = JSON.stringify(match.engine.state);
  await match.receive({ type: 'ready', player: 2, connectionId: 'reconnect' });
  expect(JSON.stringify(match.engine.state)).toBe(before);
  expect(game.stickers()).toHaveLength(1);
  await game.declareRon();
  await game.finish();
  expect(game.archive.mock.calls[0][0].rounds[0].stickers).toEqual([{ cursor: 1, sticker }]);
});

it('queues a cheap deal-in until the next deal is delivered, broadcasts it once, and updates the spectator frame first', async () => {
  const game = await setup({ spectator: true });
  await game.declareRon();
  const result = game.requests.get(2)!;
  expect(result.type).toBe('egress_endOfRoundConfirmation');
  if (result.type !== 'egress_endOfRoundConfirmation' || result.status.type !== 'ron')
    throw new Error('Expected Ron');
  expect(result.status.wins[0].points[0].amount).toBeLessThan(4000);
  expect(game.stickers()).toEqual([]);
  const start = game.updates.length;
  await game.finish();
  const sticker = game.stickers()[0];
  expect(sticker).toMatchObject({
    player: 1,
    stickerId: 'charbot.personality.human-unpredictability',
  });
  const delivered = game.updates.slice(start);
  expect(
    delivered.findIndex(
      (entry) => entry.type === 'action' && entry.action.type === 'egress_handReady'
    )
  ).toBeLessThan(delivered.findIndex((entry) => entry.type === 'sticker'));
  const watch = await new SpectatorReader(game.redis).join(match.gameId);
  if (watch.status !== 'watching') throw new Error('Expected spectator table');
  expect(watch.entry.state?.sticker).toEqual(sticker);
  expect(watch.entry.state?.roundResult).toBeUndefined();
  expect(game.stickers()).toHaveLength(1);
});

it.each([false, true])(
  'sends a big deal-in after Ron and retains it in the final replay (spectator: %s)',
  async (spectator) => {
    const game = await setup({ big: true, final: true, spectator });
    await game.declareRon();
    const result = game.requests.get(2)!;
    if (result.type !== 'egress_endOfRoundConfirmation' || result.status.type !== 'ron')
      throw new Error('Expected Ron');
    expect(result.status.wins[0].points[0].amount).toBeGreaterThanOrEqual(8000);
    expect(game.stickers()).toEqual([
      expect.objectContaining({ player: 1, stickerId: 'charbot.main-memes.crying-cat-thumbs-up' }),
    ]);
    const stickerIndex = game.updates.findIndex((entry) => entry.type === 'sticker');
    for (const player of [2, 3, 4])
      expect(
        game.updates.findIndex(
          (entry) =>
            entry.type === 'action' &&
            entry.player === player &&
            entry.action.type === 'egress_ronDeclared'
        )
      ).toBeLessThan(stickerIndex);
    if (spectator) {
      const watch = await new SpectatorReader(game.redis).join(match.gameId);
      if (watch.status !== 'watching') throw new Error('Expected spectator table');
      expect(watch.entry.state?.sticker).toEqual(game.stickers()[0]);
      expect(watch.entry.state?.roundResult?.status.type).toBe('ron');
    }
    await game.finish();
    expect(game.archive).toHaveBeenCalledOnce();
    const round = game.archive.mock.calls[0][0].rounds[0];
    expect(round.stickers).toEqual([{ cursor: round.events.length, sticker: game.stickers()[0] }]);
  }
);

it('discards a cheap reaction if the session ends without another deal', async () => {
  const game = await setup({ final: true });
  await game.declareRon();
  await game.finish();
  expect(game.stickers()).toEqual([]);
  expect(game.archive).toHaveBeenCalledOnce();
  expect(game.archive.mock.calls[0][0].rounds).toHaveLength(1);
});

it('lets the winning bot celebrate a human deal-in immediately, without accepting bot impersonation over ingress', async () => {
  const game = await setup({ botWins: true });
  await game.declareRon();
  expect(game.stickers()).toEqual([
    expect.objectContaining({ player: 2, stickerId: 'charbot.basic.kiss' }),
  ]);
  await match.receive({ type: 'sticker', player: 2, stickerId: 'charbot.basic.processing' });
  expect(game.stickers()).toHaveLength(1);
});
