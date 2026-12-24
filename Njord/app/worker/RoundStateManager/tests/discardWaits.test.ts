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

import { RoundStateManager } from '../RoundStateManager';
import { makeNewState } from '../../CurrentState';
import { rulesets } from '../../../rulesets/Rulesets';
import { notationToId } from '../../../util/notationToId';

function manager(notation: string) {
  const state = makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
  state.roundState.hands[1] = notationToId(notation);
  return new RoundStateManager(state);
}

it('scores every wait in 234567p23456789s, including structural wins with no yaku', () => {
  const round = manager('234567p23456789s');
  const before = JSON.stringify(round.state);
  const result = round.getDiscardWaits(1, round.state.roundState.hands[1]);
  const waits = (discard: string) => result[notationToId(discard)[0]];
  const expected = (tiles: string, han: number[]) =>
    notationToId(tiles).map((tile, index) => ({ tileType: Math.floor(tile / 4), han: han[index] }));
  for (const tile of notationToId('234567p47s')) expect(result[tile]).toBeUndefined();
  expect(waits('2s')).toEqual(expected('369s', [0, 0, 0]));
  expect(waits('9s')).toEqual(expected('258s', [1, 1, 1]));
  expect(waits('3s')).toEqual(expected('2s', [0]));
  expect(waits('8s')).toEqual(expected('9s', [0]));
  expect(waits('5s')).toEqual(expected('69s', [0, 0]));
  expect(waits('6s')).toEqual(expected('25s', [0, 0]));
  expect(JSON.stringify(round.state)).toBe(before);
});

it('includes open-hand waits without requiring Riichi eligibility and limits previews to legal discards', () => {
  const round = manager('23456789s111z');
  round.state.roundState.melds[1] = [
    { type: 'pon', tileIds: notationToId('555z'), takenId: notationToId('5z')[0], takenFrom: 2 },
  ];
  round.state.scores[1] = 0;
  const legal = notationToId('1z');
  const result = round.getDiscardWaits(1, legal);
  expect(Object.keys(result)).toEqual(legal.map(String));
  expect(result[legal[0]].length).toBeGreaterThan(0);
  expect(result[legal[0]].every((wait) => wait.han >= 1)).toBe(true);
});

it('previews discards from a completed open shape without a yaku, including repeated analysis', () => {
  const round = manager('123m456p789s22z');
  round.state.roundState.melds[1] = [
    { type: 'pon', tileIds: notationToId('444z'), takenId: notationToId('4z')[0], takenFrom: 2 },
  ];
  const hand = round.state.roundState.hands[1];
  const before = JSON.stringify(round.state);
  const expected = Object.fromEntries(
    hand
      .map(
        (discard) =>
          [
            discard,
            round.getHandWaits(
              1,
              hand.filter((id) => id !== discard)
            ),
          ] as const
      )
      .filter(([, waits]) => waits.length)
  );
  expect(expected[notationToId('2z')[0]]).toEqual([{ tileType: 28, han: 0 }]);
  expect(round.getDiscardWaits(1, hand)).toEqual(expected);
  expect(round.getDiscardWaits(1, hand)).toEqual(expected);
  expect(JSON.stringify(round.state)).toBe(before);
});

it('reduces Sanshoku from two han to one when a sequence is open', () => {
  const discard = notationToId('9m')[0];
  const open = manager('4569m123p123s5z');
  open.state.roundState.melds[1] = [
    { type: 'chi', tileIds: notationToId('123m'), takenId: 0, takenFrom: 4 },
  ];
  expect(open.getDiscardWaits(1, [discard])[discard]).toEqual([{ tileType: 31, han: 1 }]);
  const closed = manager('1234569m123p123s5z');
  expect(closed.getDiscardWaits(1, [discard])[discard]).toEqual([{ tileType: 31, han: 2 }]);
});

it('scores the reported 89m 789p 789s South pair with an open non-red 345p as one han', () => {
  const round = manager('189m789p789s22z');
  round.state.roundState.melds[1] = [
    { type: 'chi', tileIds: [44, 48, 53], takenId: 44, takenFrom: 4 },
  ];
  const discard = notationToId('1m')[0];
  expect(round.getDiscardWaits(1, [discard])[discard]).toEqual([{ tileType: 6, han: 1 }]);
  // The winning 7m can itself be dora even though the waiting hand has none.
  round.state.roundState.deadWall = Array(14).fill(notationToId('6m')[0]);
  expect(round.getDiscardWaits(1, [discard])[discard]).toEqual([{ tileType: 6, han: 2 }]);
});

it('does not offer improving tiles from a non-tenpai shape, and includes confirmed Riichi only', () => {
  const round = manager('147m147p147s12345z');
  expect(round.getDiscardWaits(1, round.state.roundState.hands[1])).toEqual({});
  round.state.roundState.hands[1] = notationToId('234567p23456789s');
  round.state.roundState.riichi[1] = 1;
  const discard = notationToId('8s')[0];
  expect(round.getDiscardWaits(1, [discard])[discard]).toEqual([{ tileType: 26, han: 1 }]);
});

it('scores each winning tile separately with visible dora, but dora alone does not provide a yaku', () => {
  const round = manager('234567p23456789s');
  // The first visible indicator is 1 sou, making 2 sou dora.
  round.state.roundState.deadWall = Array(14).fill(notationToId('1s')[0]);
  const discard = notationToId('9s')[0];
  expect(round.getDiscardWaits(1, [discard])[discard]).toEqual([
    { tileType: 19, han: 3 },
    { tileType: 22, han: 2 },
    { tileType: 25, han: 2 },
  ]);
  const noYaku = notationToId('3s')[0];
  expect(round.getDiscardWaits(1, [noYaku])[noYaku]).toEqual([{ tileType: 19, han: 0 }]);
});

it('distinguishes discarding the red five from an ordinary copy of the same tile', () => {
  const round = manager('11223344556677s');
  const hand = round.state.roundState.hands[1];
  hand[hand.indexOf(89)] = 91;
  const waits = round.getDiscardWaits(1, [88, 91]);
  expect(waits[88].map((wait) => wait.tileType)).toEqual(waits[91].map((wait) => wait.tileType));
  expect(waits[88].length).toBeGreaterThan(0);
  waits[88].forEach((wait, index) => expect(wait.han).toBe(waits[91][index].han + 1));
});

it('scores a final tenpai hand directly without inventing a discard or changing the round', () => {
  const round = manager('234567p2345678s');
  const before = JSON.stringify(round.state);
  expect(round.getHandWaits(1)).toEqual([
    { tileType: 19, han: 1 },
    { tileType: 22, han: 1 },
    { tileType: 25, han: 1 },
  ]);
  expect(JSON.stringify(round.state)).toBe(before);
  round.state.roundState.hands[1] = notationToId('234567p2345679s');
  expect(round.getHandWaits(1)).toEqual([{ tileType: 26, han: 0 }]);
  round.state.roundState.riichi[1] = 1;
  expect(round.getHandWaits(1)).toEqual([{ tileType: 26, han: 1 }]);
});

it('keeps open-hand values and yakuman on final-hand waits', () => {
  const round = manager('456m123p123s5z');
  round.state.roundState.melds[1] = [
    { type: 'chi', tileIds: notationToId('123m'), takenId: 0, takenFrom: 4 },
  ];
  expect(round.getHandWaits(1)).toEqual([{ tileType: 31, han: 1 }]);
  round.state.roundState.melds[1] = [];
  round.state.roundState.hands[1] = notationToId('19m19p19s1234567z');
  expect(round.getHandWaits(1)).toHaveLength(13);
  expect(round.getHandWaits(1).every((wait) => wait.yakuman === 2)).toBe(true);
});

it('matches individual thirteen-tile analysis for ready, completed, open and seeded hands', () => {
  const round = manager('234567p23456789s');
  const compare = () => {
    const hand = round.state.roundState.hands[1];
    const legal = hand.filter((_, index) => index % 2 === 0);
    const expected = Object.fromEntries(
      legal
        .map(
          (discard) =>
            [
              discard,
              round.getHandWaits(
                1,
                hand.filter((id) => id !== discard)
              ),
            ] as const
        )
        .filter(([, waits]) => waits.length)
    );
    expect(round.getDiscardWaits(1, legal)).toEqual(expected);
  };
  for (const hand of [
    '234567p23456789s',
    '123456m123p123s55z',
    '11223344556677s',
    '119m19p19s1234567z',
  ]) {
    round.state.roundState.hands[1] = notationToId(hand);
    compare();
  }
  round.state.roundState.melds[1] = [
    { type: 'chi', tileIds: notationToId('123m'), takenId: 0, takenFrom: 4 },
  ];
  round.state.roundState.hands[1] = notationToId('4569m123p123s5z');
  compare();
  round.state.roundState.melds[1] = [];
  let seed = 31;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;
  for (let deal = 0; deal < 64; deal++) {
    const wall = Array.from({ length: 136 }, (_, id) => id);
    for (let i = wall.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [wall[i], wall[j]] = [wall[j], wall[i]];
    }
    round.state.roundState.hands[1] = wall.slice(0, 14);
    compare();
  }
});

it('keeps cached structural waits private when publishing Riichi offers', () => {
  const round = manager('234567p23456789s');
  round.state.roundState.wall = [0, 1, 2, 3];
  const offers = round.checkCanDeclareRiichi();
  expect(offers).not.toBe(false);
  if (!offers) throw new Error('Missing Riichi offers');
  for (const waits of Object.values(offers)) waits.length = 0;
  const discard = notationToId('9s')[0];
  expect(round.getDiscardWaits(1, [discard])[discard]).toEqual([
    { tileType: 19, han: 1 },
    { tileType: 22, han: 1 },
    { tileType: 25, han: 1 },
  ]);
});
