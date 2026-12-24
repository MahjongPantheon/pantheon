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
import { BotStickers } from './BotStickers';
import { makeNewState } from '../CurrentState';
import { rulesets } from '../../rulesets/Rulesets';
import { canSendSticker } from '../../../../Common/stickers';

const state = () => makeNewState([1, 2, 3, 4], rulesets.get('Tenhou')!);
const start: Action = { type: 'handsReady', hands: {}, moveIdx: 0 };
const draw: Action = { type: 'tileTaken', player: 2, tile: 0, moveIdx: 1 };
const ron = (value: number, loserId = 2, winnerId = 1): ActionRonDeclared => ({
  type: 'ronDeclared',
  moveIdx: 2,
  outcome: {
    type: 'ron',
    roundIndex: 0,
    honbaCount: 0,
    loserId,
    riichi: [],
    wins: [
      {
        winnerId,
        han: 1,
        fu: 30,
        yaku: {},
        points: [{ from: loserId, to: winnerId, amount: value }],
      },
    ],
  },
});

const cases = [
  {
    action: draw,
    delayed: false,
    probability: 0.005,
    ids: [
      'charbot.main-memes.confused-nick-young',
      'charbot.basic.processing',
      'charbot.personality.calculating-options',
    ],
  },
  {
    action: ron(3900),
    delayed: true,
    probability: 0.01,
    ids: ['charbot.personality.human-unpredictability', 'charbot.main-memes.arthur-fist'],
  },
  {
    action: ron(8000),
    delayed: false,
    probability: 0.01,
    ids: [
      'charbot.main-memes.crying-cat-thumbs-up',
      'charbot.main-memes.shocked-black-guy',
      'charbot.personality.low-reserves',
    ],
  },
  {
    action: ron(1000, 1, 2),
    delayed: false,
    probability: 0.01,
    ids: ['charbot.basic.kiss', 'charbot.personality.recalibrating'],
  },
];

it.each(cases)(
  'uses one probability roll and uniformly selects approved stickers: $ids',
  ({ action, delayed, probability, ids }) => {
    for (const [index, stickerId] of ids.entries()) {
      const random = vi
        .fn()
        .mockReturnValueOnce(probability - 0.000001)
        .mockReturnValueOnce((index + 0.5) / ids.length);
      const stickers = new BotStickers([2], random);
      const immediate = stickers.onAction(action, state());
      if (delayed) expect(immediate).toEqual([]);
      expect(delayed ? stickers.onAction(start, state()) : immediate).toEqual([
        { player: 2, stickerId },
      ]);
      expect(random).toHaveBeenCalledTimes(2);
      expect(canSendSticker(stickerId, { characterId: 'charbot', bondUnlocked: false })).toBe(true);
    }
  }
);

it.each(cases)(
  'does not send at or above the probability boundary: $probability, $ids',
  ({ action, probability }) => {
    for (const roll of [probability, 0.5, 0.999999]) {
      const random = vi.fn(() => roll);
      const stickers = new BotStickers([2], random);
      expect(stickers.onAction(action, state())).toEqual([]);
      expect(stickers.onAction(start, state())).toEqual([]);
      expect(random).toHaveBeenCalledOnce();
    }
  }
);

it('counts dealer openings, ordinary draws and calls, without extra rolls for own kans or replacement draws', () => {
  const random = vi.fn(() => 0);
  const stickers = new BotStickers([2], random);
  const game = state();
  game.currentRound = 1;
  expect(stickers.onAction(start, game)).toHaveLength(1);
  expect(stickers.onAction(draw, game)).toHaveLength(1);
  for (const type of ['chi', 'pon', 'ankan', 'daiminkan', 'shominkan'] as const) {
    const action = {
      type: 'meldDeclared',
      player: 2,
      moveIdx: 2,
      meld: { type, tileIds: [0, 1, 2], takenId: 2, takenFrom: 1, upgradeTileId: 3 },
    } as ActionMeldDeclared;
    expect(stickers.onAction(action, game)).toHaveLength(
      ['chi', 'pon', 'daiminkan'].includes(type) ? 1 : 0
    );
  }
  expect(
    stickers.onAction(
      { type: 'replacementTileTaken', player: 2, replacementTile: 4, moveIdx: 3 },
      game
    )
  ).toEqual([]);
  expect(stickers.onAction({ ...draw, player: 1 }, game)).toEqual([]);
  expect(random).toHaveBeenCalledTimes(10);
});

it.each([0, 1, 5])('never rolls a turn reaction for a bot in riichi (position %i)', (position) => {
  const random = vi.fn(() => 0);
  const stickers = new BotStickers([2], random);
  const game = state();
  game.currentRound = 1;
  game.roundState.riichi[2] = position;
  expect(stickers.onAction(start, game)).toEqual([]);
  expect(stickers.onAction(draw, game)).toEqual([]);
  expect(random).not.toHaveBeenCalled();
});

it.each([3999, 4000, 7999, 8000])(
  'uses hand value thresholds, excluding honba and riichi bonuses: %i',
  (value) => {
    const random = vi.fn(() => 0);
    const stickers = new BotStickers([2], random);
    const action = ron(value);
    action.outcome.honbaCount = 10;
    action.outcome.riichi = [2, 3, 4];
    expect(stickers.onAction(action, state())).toHaveLength(value >= 8000 ? 1 : 0);
    expect(stickers.onAction(start, state())).toHaveLength(value < 4000 ? 1 : 0);
    expect(random).toHaveBeenCalledTimes(value < 4000 || value >= 8000 ? 2 : 0);
  }
);

it('sends a cheap deal-in reaction once, only after the next deal starts', () => {
  const stickers = new BotStickers([2], () => 0);
  expect(stickers.onAction(ron(1000), state())).toEqual([]);
  expect(
    stickers.onAction({ type: 'tileDiscarded', player: 1, tile: 0, moveIdx: 3 }, state())
  ).toEqual([]);
  expect(stickers.onAction(start, state())).toEqual([
    { player: 2, stickerId: 'charbot.personality.human-unpredictability' },
  ]);
  expect(stickers.onAction(start, state())).toEqual([]);
});

it('uses the largest winning hand in multiple Ron and never celebrates another bot dealing in', () => {
  const stickers = new BotStickers([2, 3], () => 0);
  const action = ron(3900);
  action.outcome.wins.push(ron(3900, 2, 3).outcome.wins[0]);
  expect(stickers.onAction(action, state())).toEqual([]);
  expect(stickers.onAction(start, state())).toEqual([
    { player: 2, stickerId: 'charbot.personality.human-unpredictability' },
  ]);
  action.outcome.wins[1].points[0].amount = 8000;
  expect(stickers.onAction(action, state())).toEqual([
    { player: 2, stickerId: 'charbot.main-memes.crying-cat-thumbs-up' },
  ]);
  expect(stickers.onAction(start, state())).toEqual([]);
});

it('lets each winning bot react to a human deal-in, and ignores human-only Ron and Tsumo', () => {
  const stickers = new BotStickers([2, 3], () => 0);
  const action = ron(1000, 1, 2);
  action.outcome.wins.push(ron(8000, 1, 3).outcome.wins[0]);
  expect(stickers.onAction(action, state())).toEqual([
    { player: 2, stickerId: 'charbot.basic.kiss' },
    { player: 3, stickerId: 'charbot.basic.kiss' },
  ]);
  expect(stickers.onAction(ron(8000, 1, 4), state())).toEqual([]);
  expect(
    stickers.onAction(
      {
        type: 'tsumoDeclared',
        moveIdx: 3,
        outcome: {
          ...action.outcome,
          type: 'tsumo',
          winnerId: 2,
          points: [],
          han: 1,
          fu: 30,
          yaku: {},
        },
      },
      state()
    )
  ).toEqual([]);
});
