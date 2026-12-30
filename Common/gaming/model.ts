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

import type { Meld } from './types';
import { replayFrame, type ReplayGame } from '../replay/model';

export const gamingAchievementReward = 2000;

export type GamingWin = {
  playerId: number;
  wind: number;
  style: 'riichi' | 'open' | 'damaten';
  han: number;
  fu: number;
  yakuman: number;
  yaku: Record<string, number>;
  dora: number;
  value: number;
  hand: number[];
  winningTile?: number;
  melds: Meld[];
  players: number[];
  indicators: number[];
  ura: number[];
  round: number;
  tsumo: boolean;
  redDora: boolean;
};

export type GamingCounters = {
  matches: number;
  places: number[];
  winds: number[];
  dora: number;
  maxDora: number;
  highScores: number[];
  yakumans: Record<string, number>;
};
export const emptyGamingCounters = (): GamingCounters => ({
  matches: 0,
  places: [0, 0, 0, 0],
  winds: [0, 0, 0, 0],
  dora: 0,
  maxDora: 0,
  highScores: [0, 0, 0],
  yakumans: {},
});

/** Hand strength before dealer multipliers, honba and riichi sticks. */
export function handValue(han: number, fu: number, yakuman: number) {
  if (yakuman) return 8000 * yakuman;
  if (han >= 13) return 8000;
  if (han >= 11) return 6000;
  if (han >= 8) return 4000;
  if (han >= 6) return 3000;
  return han >= 5 ? 2000 : Math.min(2000, fu * 2 ** (han + 2));
}

/** Count the actual bonus tiles, including in yakuman hands whose scorer omits bonus yaku. */
export function winningDora(
  tiles: number[],
  indicators: number[],
  ura: number[],
  redDora: boolean
) {
  const next = (value: number) =>
    value < 27
      ? Math.floor(value / 9) * 9 + ((value + 1) % 9)
      : value < 31
        ? 27 + ((value - 27 + 1) % 4)
        : 31 + ((value - 31 + 1) % 3);
  const bonuses = [...indicators, ...ura].map((id) => next(Math.floor(id / 4)));
  return tiles.reduce(
    (total, id) =>
      total +
      bonuses.filter((value) => value === Math.floor(id / 4)).length +
      (redDora && [19, 55, 91].includes(id) ? 1 : 0),
    0
  );
}

export function gamingWins(game: ReplayGame): GamingWin[] {
  const players = game.players.map((player) => player.id);
  return game.rounds.flatMap((round) => {
    const status = round.result.status;
    if (status.type !== 'ron' && status.type !== 'tsumo') return [];
    const frame = replayFrame(game, round, round.events.length);
    return (status.type === 'ron' ? status.wins : [status]).map((win) => {
      const seat = players.indexOf(win.winnerId);
      const melds = frame.melds[seat];
      const yakuman =
        win.han === 0
          ? Object.values(win.yaku).reduce((sum, value) => sum + (value >= 13 ? value / 13 : 0), 0)
          : 0;
      const reveal = round.result.revealedHands?.[win.winnerId];
      const winningTile = reveal?.winningTile ?? reveal?.drawnTile;
      const hand = reveal?.hand ?? frame.hands[seat];
      const indicators = round.result.deadWall?.dora ?? frame.indicators;
      const ura = round.result.status.riichi.includes(win.winnerId)
        ? (round.result.deadWall?.ura ?? [])
        : [];
      const tiles = [
        ...new Set([
          ...hand,
          ...(winningTile === undefined ? [] : [winningTile]),
          ...melds.flatMap((meld) => meld.tileIds),
        ]),
      ];
      return {
        playerId: win.winnerId,
        // Seat at this hand, independently of the hand's tiles or yaku.
        wind: (seat - (round.index % 4) + 4) % 4,
        style: status.riichi.includes(win.winnerId)
          ? ('riichi' as const)
          : melds.some((meld) => meld.type !== 'ankan')
            ? ('open' as const)
            : ('damaten' as const),
        han: win.han,
        fu: win.fu,
        yakuman,
        yaku: win.yaku,
        dora: winningDora(tiles, indicators, ura, game.redDora),
        value: handValue(win.han, win.fu, yakuman),
        hand:
          winningTile !== undefined && !hand.includes(winningTile)
            ? [...hand, winningTile]
            : [...hand],
        winningTile,
        melds: structuredClone(melds),
        players,
        indicators,
        ura,
        round: round.index,
        tsumo: status.type === 'tsumo',
        redDora: game.redDora !== false,
      };
    });
  });
}

export function countGamingSession(
  counters: GamingCounters,
  place: number,
  score: number,
  wins: GamingWin[]
) {
  const next = structuredClone(counters);
  next.matches++;
  next.places[place - 1]++;
  [50000, 75000, 90000].forEach((limit, index) => {
    if (score > limit) next.highScores[index]++;
  });
  for (const win of wins) {
    next.winds[win.wind]++;
    next.dora += win.dora;
    next.maxDora = Math.max(next.maxDora, win.dora);
    for (const [id, value] of Object.entries(win.yaku))
      if (Number(id) <= 16 && value >= 13) next.yakumans[id] = (next.yakumans[id] ?? 0) + 1;
    if (!win.yakuman && win.han >= 13) next.yakumans.kazoe = (next.yakumans.kazoe ?? 0) + 1;
  }
  return next;
}

export function gamingAchievements(counters: GamingCounters) {
  const items: Array<{
    id: string;
    title: string;
    category: string;
    progress: number;
    target: number;
    family: string;
  }> = [];
  const add = (
    id: string,
    title: string,
    category: string,
    progress: number,
    target: number,
    family = id
  ) => items.push({ id, title, category, progress, target, family });
  for (const target of [1, 10, 100, 1000]) {
    add(
      `played-${target}`,
      `Play ${target} matches`,
      'Matches',
      counters.matches,
      target,
      'played'
    );
    add(`won-${target}`, `Win ${target} matches`, 'Matches', counters.places[0], target, 'won');
    ['East', 'South', 'West', 'North'].forEach((wind, index) =>
      add(
        `wind-${index}-${target}`,
        `Win ${target} hands as ${wind}`,
        'Matches',
        counters.winds[index],
        target,
        `wind-${index}`
      )
    );
  }
  for (const target of [10, 100, 1000]) {
    add(`dora-${target}`, `Collect ${target} dora`, 'Results', counters.dora, target, 'dora');
    [50000, 75000, 90000].forEach((score, index) =>
      add(
        `score-${score}-${target}`,
        `Finish above ${score.toLocaleString('en-US')} points ${target} times`,
        'Results',
        counters.highScores[index],
        target,
        `score-${score}`
      )
    );
  }
  for (const target of [3, 5, 7, 9, 11, 13])
    add(
      `hand-dora-${target}`,
      `Win with ${target} dora`,
      'Results',
      counters.maxDora,
      target,
      'hand-dora'
    );
  const yakumans = [
    'Kokushi musou (13-sided)',
    'Kokushi musou',
    'Chuuren poutou (9-sided)',
    'Chuuren poutou',
    'Suuankou tanki',
    'Suuankou',
    'Daisuushii',
    'Shousuushii',
    'Daisangen',
    'Tsuuiisou',
    'Ryuuiisou',
    'Chinroutou',
    'Suukantsu',
    'Tenhou',
    'Chiihou',
    'Renhou',
    'Daisharin',
  ];
  yakumans.forEach((name, id) =>
    add(`yakuman-${id}`, name, 'Yakuman', counters.yakumans[id] ?? 0, 1)
  );
  add('yakuman-kazoe', 'Counted yakuman', 'Yakuman', counters.yakumans.kazoe ?? 0, 1);
  return items;
}
