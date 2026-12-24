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

import assert from 'node:assert/strict';
import { test } from 'vitest';
import { decide, type Request } from 'rs-mahjong-bot-node';
import { fromNjord, toNjordReaction, type NjordSnapshot } from './rustBotAdapter';

function request(): Request {
  const hand = [12, 17, 32, 36, 53, 68, 72, 73, 74, 80, 84, 89, 92, 96];
  const player = (initialSeat: number) => ({ score: 25000, initialSeat });
  return {
    table: {
      seat: 0,
      dealer: 1,
      roundIndex: 0,
      tilesRemaining: 60,
      hand,
      drawnTile: 96,
      doraIndicators: [33],
      players: [player(0), player(1), player(2), player(3)],
    },
    legalActions: hand.map((tile) => ({ type: 'discard', tile, riichi: false })),
  };
}

function snapshot(): NjordSnapshot {
  const r = request();
  const ids = [101, 205, 309, 413];
  return {
    players: ids,
    hand: [...r.table.hand],
    drawnTile: { player: 101, tile: r.table.drawnTile! },
    currentRound: 0,
    honbaCount: 0,
    riichiCount: 0,
    tilesRemaining: 60,
    scores: Object.fromEntries(ids.map((id) => [id, 25000])),
    discards: {},
    melds: {},
    riichi: {},
    indicators: (r.table.doraIndicators ?? []).map(
      (i) =>
        (i < 27
          ? Math.floor(i / 9) * 9 + (((i % 9) + 1) % 9)
          : i < 31
            ? 27 + ((i - 27 + 1) % 4)
            : 31 + ((i - 31 + 1) % 3)) + 1
    ),
  };
}

test('Njord adapter maps physical IDs, value-only indicators, red fives and reactions', () => {
  const data = snapshot();
  const input = fromNjord(
    data,
    { type: 'egress_tileTaken', player: 101, status: { takenTile: data.drawnTile!.tile } },
    101
  );
  assert.deepEqual(input.table.rules?.redFives, [19, 55, 91]);
  assert.deepEqual(input.table.doraIndicators, request().table.doraIndicators);
  const enriched = fromNjord(
    { ...data, indicators: [6] },
    { type: 'egress_tileTaken', player: 101, status: { takenTile: data.drawnTile!.tile } },
    101,
    { doraIndicatorTiles: [19] }
  );
  assert.deepEqual(enriched.table.doraIndicatorTiles, [19]);
  assert.doesNotThrow(() => decide(enriched));
  data.indicators = [1, 10, 19, 28, 32];
  assert.deepEqual(
    fromNjord(
      data,
      { type: 'egress_tileTaken', player: 101, status: { takenTile: data.drawnTile!.tile } },
      101
    ).table.doraIndicators,
    [8, 17, 26, 30, 33]
  );
  const result = decide(input);
  assert.ok(result.action.type === 'discard');
  assert.deepEqual(toNjordReaction(result, 101, data.players), {
    type: 'discardTile',
    player: 101,
    tile: result.action.tile,
    riichi: result.action.riichi,
  });
  assert.throws(
    () => fromNjord(data, { type: 'egress_tileTaken', player: 205 }, 101),
    /not addressed/
  );
});

test('Njord adapter preserves explicit chi/pon/red variants and source identity', () => {
  const data = snapshot();
  data.hand = [0, 4, 8, 12, 16, 20, 24, 28, 32, 36, 40, 44, 48];
  delete data.drawnTile;
  data.indicators = [];
  data.discards = { 413: [52] };
  const input = fromNjord(
    data,
    {
      type: 'egress_tileDiscarded',
      player: 413,
      status: { discardedTile: 52, canChi: [[44, 48]], canPon: false },
    },
    101
  );
  const offered = input.legalActions.find((a) => a.type === 'meld');
  assert.ok(offered?.type === 'meld');
  assert.deepEqual(offered.meld, { kind: 'chi', tiles: [44, 48, 52], calledTile: 52, from: 3 });
  const reaction = toNjordReaction({ action: offered }, 101, data.players);
  assert.ok(reaction.type === 'declareMeld');
  assert.equal(reaction.meld.takenFrom, 413);
  assert.throws(() => toNjordReaction({ action: offered }, 101), /Player IDs/);
});

test('Njord kan requests use status.player and tuple-shaped shominkan choices', () => {
  const data = snapshot();
  data.hand = [0, 4, 8, 12, 16, 20, 24, 28, 32, 36, 43];
  data.drawnTile = { player: 101, tile: 43 };
  data.indicators = [];
  data.melds = { 101: [{ type: 'pon', tileIds: [40, 41, 42], takenId: 42, takenFrom: 205 }] };
  const input = fromNjord(
    data,
    {
      type: 'egress_tileTaken',
      player: 101,
      status: { takenTile: 43, canShominkan: [[[40, 41, 42], 43]] },
    },
    101
  );
  const addedKan = input.legalActions.find((a) => a.type === 'meld');
  assert.ok(addedKan?.type === 'meld');
  assert.deepEqual(addedKan.meld.tiles, [40, 41, 42, 43]);
  const other = snapshot();
  other.hand.pop();
  delete other.drawnTile;
  other.indicators = [];
  const kan = fromNjord(
    other,
    {
      type: 'egress_shominkanDeclared',
      status: {
        player: 205,
        canRon: true,
        meld: { type: 'shominkan', tileIds: [120, 121, 122, 123], takenId: 120, takenFrom: 309 },
      },
    },
    101
  );
  assert.equal(kan.offeredBy, 1);
  assert.equal(kan.offeredTile, 123);
  assert.deepEqual(toNjordReaction({ action: { type: 'abort' } }, 101), {
    type: 'declareKyushukyuhai',
    player: 101,
  });
});

test('Njord post-call adapter excludes same-tile and swap-call kuikae discards', () => {
  const data = snapshot();
  data.hand = [1, 12, 16, 20, 24, 28, 32, 36, 40, 44, 48];
  data.melds = { 101: [{ type: 'chi', tileIds: [0, 4, 8], takenId: 0, takenFrom: 413 }] };
  data.indicators = [];
  delete data.drawnTile;
  const input = fromNjord(
    data,
    { type: 'meldDeclared', player: 101, meld: data.melds[101][0] },
    101
  );
  assert.equal(
    input.legalActions.some((a) => a.type === 'discard' && (a.tile === 1 || a.tile === 12)),
    false
  );
  assert.ok(input.legalActions.some((a) => a.type === 'discard' && a.tile === 16));
});

test('adapter forwards caller-owned context, policy, rules and public history', () => {
  const data = snapshot();
  const context = { handState: { shanten: 1, waits: [0, 1], ukeire: 7 } };
  const policy = { defenceEnabled: false, lookahead: 1 as const, tenpaiDangerAdjustment: 1 };
  const history = { discards: [{ tile: 0, turn: 1, tsumogiri: true }], safeTileTypes: [0] };
  const event = {
    type: 'egress_tileTaken',
    player: 101,
    status: { takenTile: data.drawnTile!.tile },
  };
  const before = structuredClone(data);
  const input = fromNjord(data, event, 101, {
    context,
    policy,
    rules: { openTanyao: false, redFives: [], lastRound: 3 },
    publicPlayers: { 205: history },
  });
  assert.deepEqual(input.context, context);
  assert.deepEqual(input.table.policy, policy);
  assert.notEqual(input.table.policy, policy);
  assert.deepEqual(input.table.rules, { openTanyao: false, redFives: [], lastRound: 3 });
  assert.deepEqual(input.table.players[1].discards, history.discards);
  assert.deepEqual(input.table.players[1].safeTileTypes, [0]);
  assert.deepEqual(data, before);
  const next = fromNjord(data, event, 101);
  assert.equal(next.table.policy, undefined);
  assert.deepEqual(next.context, {});
  assert.deepEqual(next.table.players[1].discards, []);
});
