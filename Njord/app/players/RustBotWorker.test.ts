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
import * as policy from 'rs-mahjong-bot-node';
import { RustBotWorker } from './RustBotWorker';
import * as adapter from './rustBotAdapter';
import type { BotSnapshot } from './BotWorker';
import { notationToId } from '../util/notationToId';

vi.mock('rs-mahjong-bot-node', { spy: true });
vi.mock('./rustBotAdapter', { spy: true });

function snapshot(notation: string): BotSnapshot {
  return {
    players: [1, -1, -2, -3],
    hand: notationToId(notation),
    currentRound: 0,
    honbaCount: 0,
    riichiCount: 0,
    tilesRemaining: 60,
    scores: { 1: 25000, [-1]: 25000, [-2]: 25000, [-3]: 25000 },
    discards: {},
    melds: {},
    riichi: {},
    indicators: [32],
    doraIndicatorTiles: [135],
    rules: { openTanyao: true, redFives: [19, 55, 91], lastRound: 7 },
  };
}

function draw(table: BotSnapshot, overrides: Partial<TileTakenStatus> = {}): ActionEgressTileTaken {
  const tile = table.hand.at(-1)!;
  table.drawnTile = { player: -1, tile };
  return {
    type: 'egress_tileTaken',
    player: -1,
    status: {
      takenTile: tile,
      firstTake: false,
      canTsumo: false,
      canAbort: false,
      canAnkan: false,
      canShominkan: false,
      canRiichi: false,
      ...overrides,
    },
  };
}

afterEach(() => vi.restoreAllMocks());

it('forwards independent policy settings through the local adapter to the WASM policy', () => {
  const table = snapshot('123456m234p2347s7z');
  const action = draw(table);
  const settings = { defenceEnabled: false, lookahead: 1 as const, tenpaiDangerAdjustment: 1 };
  const bot = new RustBotWorker(-1, settings, { min: 100, max: 500 });
  bot.connect();
  vi.mocked(adapter.fromNjord).mockClear();
  const reaction = bot.react(action, table);
  expect(reaction?.type).toBe('discardTile');
  expect(vi.mocked(adapter.fromNjord).mock.calls[0][3]?.policy).toEqual(settings);
  expect(bot.responseDelayMs).toEqual({ min: 100, max: 500 });
  bot.disconnect();
});

it('uses the real WASM policy to choose from the hand instead of always discarding the draw', () => {
  const table = snapshot('123456m234p2347s7z');
  // The useful 4s draw completes 234s; an isolated tile should leave the hand.
  const action = draw(table, { takenTile: table.hand[11] });
  table.drawnTile = { player: -1, tile: action.status.takenTile };
  const bot = new RustBotWorker(-1);
  expect(bot.react(action, table)).toBeUndefined();
  bot.connect();
  const reaction = bot.react(action, table);
  expect(reaction?.type).toBe('discardTile');
  if (reaction?.type !== 'discardTile') throw new Error('Expected discard');
  expect(table.hand).toContain(reaction.tile);
  expect(reaction.tile).not.toBe(action.status.takenTile);
  expect(bot.react({ ...action, player: -2 }, table)).toBeUndefined();
  expect(bot.react({ type: 'egress_tileTakenByOther', player: -2 }, table)).toBeUndefined();
  bot.disconnect();
  expect(bot.react(action, table)).toBeUndefined();
});

it('declares an offered win and legal riichi using Njord physical tile IDs', () => {
  const bot = new RustBotWorker(-1);
  bot.connect();
  const winning = snapshot('123456789m123p11z');
  expect(bot.react(draw(winning, { canTsumo: true }), winning)).toEqual({
    type: 'declareTsumo',
    player: -1,
  });
  const ready = snapshot('123456789m123p12z');
  const honors = ready.hand.filter((tile) => tile >= 108);
  const reaction = bot.react(
    draw(ready, {
      canRiichi: Object.fromEntries(honors.map((tile) => [tile, []])),
    }),
    ready
  );
  expect(reaction?.type).toBe('discardTile');
  if (reaction?.type !== 'discardTile') throw new Error('Expected riichi discard');
  expect(honors).toContain(reaction.tile);
  expect(reaction.riichi).toBe(true);
});

it('calls yakuhai and preserves its legal post-call discard plan', () => {
  const spy = vi.mocked(policy.decide);
  spy.mockClear();
  const bot = new RustBotWorker(-1);
  bot.connect();
  const table = snapshot('234m345p55778s55z');
  table.indicators = [23];
  table.doraIndicatorTiles = [84];
  table.discards[1] = [126];
  const action: ActionEgressTileDiscarded = {
    type: 'egress_tileDiscarded',
    player: 1,
    status: {
      discardedTile: 126,
      isRiichi: false,
      isFuriten: false,
      canRon: false,
      canKan: false,
      canPon: [[124, 125]],
      canChi: false,
    },
  };
  const reaction = bot.react(action, table);
  expect(reaction).toEqual({
    type: 'declareMeld',
    player: -1,
    meld: { type: 'pon', tileIds: [124, 125, 126], takenId: 126, takenFrom: 1 },
  });
  if (reaction?.type !== 'declareMeld') throw new Error('Expected pon');
  const planned = (spy.mock.results[0].value as policy.Decision).context.plannedDiscard;
  table.hand = table.hand.filter((tile) => !reaction.meld.tileIds.includes(tile));
  table.melds[-1] = [reaction.meld];
  const discard = bot.react(
    { type: 'meldDeclared', player: -1, moveIdx: 1, meld: reaction.meld },
    table
  );
  expect(discard?.type).toBe('discardTile');
  if (discard?.type !== 'discardTile') throw new Error('Expected post-call discard');
  expect(discard.tile).toBe(planned);
  expect(table.hand).toContain(discard.tile);
  expect(Math.floor(discard.tile / 4)).not.toBe(31);
  expect(discard.riichi).toBe(false);
});

it('does not retain a simulated discard plan when another call wins the response window', () => {
  const spy = vi.mocked(policy.decide);
  spy.mockClear();
  const bot = new RustBotWorker(-1);
  bot.connect();
  const table = snapshot('234m345p55778s55z');
  table.indicators = [23];
  table.doraIndicatorTiles = [84];
  table.discards[1] = [126];
  const reaction = bot.react(
    {
      type: 'egress_tileDiscarded',
      player: 1,
      status: {
        discardedTile: 126,
        isRiichi: false,
        isFuriten: false,
        canRon: false,
        canKan: false,
        canPon: [[124, 125]],
        canChi: false,
      },
    },
    table
  );
  expect(reaction?.type).toBe('declareMeld');
  table.hand.push(108);
  bot.react(draw(table), table);
  expect(spy.mock.calls[1][0].context).toEqual({});
});

it("provides Njord's upgrade tile when the policy declares an added kan", () => {
  const bot = new RustBotWorker(-1);
  bot.connect();
  const table = snapshot('3455567m222s');
  table.hand.push(131);
  const pon: MeldPon = { type: 'pon', tileIds: [128, 129, 130], takenId: 130, takenFrom: 1 };
  table.melds[-1] = [pon];
  expect(bot.react(draw(table, { canShominkan: [[pon.tileIds, 131]] }), table)).toEqual({
    type: 'declareMeld',
    player: -1,
    meld: { ...pon, type: 'shominkan', tileIds: [128, 129, 130, 131], upgradeTileId: 131 },
  });
});

it('masks furiten ron offers and ignores its own declaration notifications', () => {
  const bot = new RustBotWorker(-1);
  bot.connect();
  const table = snapshot('123m123p789s555z1m');
  const action: ActionEgressTileDiscarded = {
    type: 'egress_tileDiscarded',
    player: 1,
    status: {
      discardedTile: 2,
      isRiichi: false,
      isFuriten: true,
      canRon: true,
      canKan: false,
      canPon: false,
      canChi: false,
    },
  };
  table.discards[1] = [2];
  expect(bot.react(action, table)).toEqual({ type: 'pass', player: -1 });
  expect(bot.react({ ...action, status: { ...action.status, isFuriten: false } }, table)).toEqual({
    type: 'declareRon',
    player: -1,
  });
  expect(bot.react({ ...action, player: -1 }, table)).toBeUndefined();
  expect(
    bot.react(
      {
        type: 'meldDeclared',
        player: -1,
        moveIdx: 1,
        meld: { type: 'ankan', tileIds: [0, 1, 2, 3] },
      },
      table
    )
  ).toBeUndefined();
});

it('keeps policy context per bot and resets it on each deal', () => {
  const spy = vi.mocked(policy.decide);
  spy.mockClear();
  const first = new RustBotWorker(-1);
  const second = new RustBotWorker(-1);
  first.connect();
  second.connect();
  const table = snapshot('123456789m123p12z');
  const action = draw(table);
  first.react(action, table);
  const returned = spy.mock.results[0].value as policy.Decision;
  first.react(action, table);
  expect(spy.mock.calls[1][0].context).toEqual(returned.context);
  second.react(action, table);
  expect(spy.mock.calls[2][0].context).toEqual({});
  first.react({ type: 'egress_handReady', hand: table.hand }, table);
  first.react(action, table);
  expect(spy.mock.calls[3][0].context).toEqual({});
});
