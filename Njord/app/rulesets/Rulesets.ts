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

import { Ruleset } from './Ruleset';
import { Yaku } from '../util/yaku';

export const rulesets: Map<string, Ruleset> = new Map([
  [
    'EMA',
    {
      title: 'EMA',
      uma: [15000, 5000, -5000, -15000],
      equalizeUma: true,
      oka: 0,
      excludedYaku: [],
      goalPoints: 30000,
      playAdditionalRounds: false,
      riichiGoesToWinner: true,
      startPoints: 30000,
      atamahane: false,
      tobi: false,
      kazoeYakuman: false,
      kiriageMangan: false,
      kuitan: true,
      akadora: false,
      agariyame: false,
      stackingYakumans: false,
      nagashiMangan: false,
      yakuWithPao: [Yaku.DAISANGEN, Yaku.DAISUUSHI],
      tonpuusen: false,
    },
  ],
  [
    'WRC',
    {
      title: 'WRC',
      uma: [15000, 5000, -5000, -15000],
      equalizeUma: true,
      oka: 0,
      excludedYaku: [],
      goalPoints: 30000,
      playAdditionalRounds: false,
      riichiGoesToWinner: true,
      startPoints: 30000,
      atamahane: true,
      tobi: false,
      kazoeYakuman: false,
      kiriageMangan: true,
      kuitan: true,
      akadora: false,
      agariyame: false,
      stackingYakumans: false,
      nagashiMangan: false,
      yakuWithPao: [Yaku.DAISANGEN, Yaku.DAISUUSHI],
      tonpuusen: false,
    },
  ],
  [
    'Tenhou',
    {
      title: 'Tenhou',
      delayedKanDora: true,
      uma: [15000, 5000, -5000, -15000],
      equalizeUma: false,
      oka: 20000,
      excludedYaku: [],
      goalPoints: 30000,
      playAdditionalRounds: true,
      riichiGoesToWinner: true,
      startPoints: 25000,
      atamahane: false,
      tobi: true,
      kazoeYakuman: true,
      kiriageMangan: false,
      kuitan: true,
      akadora: true,
      agariyame: true,
      stackingYakumans: true,
      nagashiMangan: true,
      yakuWithPao: [Yaku.DAISANGEN, Yaku.DAISUUSHI],
      tonpuusen: false,
    },
  ],
  [
    'Tenhou Tonpuusen',
    {
      title: 'Tenhou Tonpuusen',
      delayedKanDora: true,
      uma: [15000, 5000, -5000, -15000],
      equalizeUma: false,
      oka: 20000,
      excludedYaku: [],
      goalPoints: 30000,
      playAdditionalRounds: true,
      riichiGoesToWinner: true,
      startPoints: 25000,
      atamahane: false,
      tobi: true,
      kazoeYakuman: true,
      kiriageMangan: false,
      kuitan: true,
      akadora: true,
      agariyame: true,
      stackingYakumans: true,
      nagashiMangan: true,
      yakuWithPao: [Yaku.DAISANGEN, Yaku.DAISUUSHI],
      tonpuusen: true,
    },
  ],
]);
