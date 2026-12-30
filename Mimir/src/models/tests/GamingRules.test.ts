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

import type { Tsumo } from '../../../../Common/gaming/types.js';
import { gamingFixture } from '../../tests/gamingFixture.js';
import {
  gamingWins,
  countGamingSession,
  emptyGamingCounters,
  gamingAchievements,
  handValue,
  winningDora,
} from '../../../../Common/gaming/model.js';
import { ratingBounds } from '../../../../Common/gaming/rating.js';

it('counts hand wins by the winner’s current seat, without requiring wind tiles or wind yaku', () => {
  const game = gamingFixture();
  for (const round of [0, 1, 2, 3, 4, 5]) {
    game.rounds[0].index = round;
    const [win] = gamingWins(game);
    expect(win.wind).toBe((1 - (round % 4) + 4) % 4);
    expect(win.yaku).toEqual({ 32: 1 });
    const counts = countGamingSession(emptyGamingCounters(), 2, 45000, [win]);
    expect(counts.winds[win.wind]).toBe(1);
    expect(counts.winds.reduce((sum, count) => sum + count, 0)).toBe(1);
    expect(counts.places).toEqual([0, 1, 0, 0]);
  }
});

it('counts normal, red and ura dora, repeated indicators, winds and dragons', () => {
  expect(winningDora([19, 55, 91], [12, 12], [48, 84], true)).toBe(7);
  expect(winningDora([19, 55, 91], [12], [], false)).toBe(1);
  expect(winningDora([108, 124], [120, 132], [], false)).toBe(2);
  const game = gamingFixture();
  const status = game.rounds[0].result.status as Tsumo;
  status.han = 0;
  status.yaku = { 8: 13 };
  expect(gamingWins(game)[0].dora).toBe(4);
  status.riichi = [2];
  expect(gamingWins(game)[0].style).toBe('riichi');
});

it('unlocks lower dora and score milestones and keeps strict score thresholds', () => {
  const [win] = gamingWins(gamingFixture());
  win.dora = 13;
  let counts = emptyGamingCounters();
  for (let i = 0; i < 10; i++) counts = countGamingSession(counts, 1, 90001, [win]);
  const earned = gamingAchievements(counts)
    .filter((item) => item.progress >= item.target)
    .map((item) => item.id);
  expect(earned).toEqual(
    expect.arrayContaining([
      'played-1',
      'played-10',
      'won-10',
      'wind-0-10',
      'hand-dora-3',
      'hand-dora-13',
      'dora-100',
      'score-50000-10',
      'score-75000-10',
      'score-90000-10',
    ])
  );
  expect(countGamingSession(emptyGamingCounters(), 1, 90000, []).highScores).toEqual([1, 1, 0]);
});

it('separates natural and counted yakuman and compares hands without dealer or honba multipliers', () => {
  const [win] = gamingWins(gamingFixture());
  let counts = countGamingSession(emptyGamingCounters(), 1, 45000, [
    { ...win, han: 0, yakuman: 3, yaku: { 6: 26, 9: 13 } },
  ]);
  counts = countGamingSession(counts, 1, 45000, [{ ...win, han: 13, yakuman: 0 }]);
  expect(counts.yakumans).toEqual({ 6: 1, 9: 1, kazoe: 1 });
  expect(handValue(4, 30, 0)).toBe(1920);
  expect(handValue(5, 30, 0)).toBe(2000);
  expect(handValue(0, 0, 2)).toBe(16000);
  expect(ratingBounds('ROOKIE')).toEqual({ min: 0, max: 450 });
  expect(ratingBounds('GRANDMASTER').max).toBeUndefined();
});

it('provides stable independent families for progressive achievement targets', () => {
  const items = gamingAchievements(emptyGamingCounters());
  const family = (name: string) => items.filter((item) => item.family === name);
  expect(family('played').map((item) => item.target)).toEqual([1, 10, 100, 1000]);
  expect(family('won').map((item) => item.target)).toEqual([1, 10, 100, 1000]);
  for (let wind = 0; wind < 4; wind++) expect(family('wind-' + wind)).toHaveLength(4);
  for (const score of [50000, 75000, 90000])
    expect(family('score-' + score).map((item) => item.target)).toEqual([10, 100, 1000]);
  expect(family('dora').map((item) => item.target)).toEqual([10, 100, 1000]);
  expect(family('hand-dora').map((item) => item.target)).toEqual([3, 5, 7, 9, 11, 13]);
  expect(items.every((item) => item.family.length > 0)).toBe(true);
});
