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

import type { RulesetConfig } from 'tsclients/proto/atoms.pb';
import type { Ruleset } from '../../rulesets/Ruleset';
import { rulesets } from '../../rulesets/Rulesets';

export function eventRuleset(rules: RulesetConfig): Ruleset {
  if (rules.withSanma) throw new Error('Njord currently requires four players');
  if (rules.honbaValuePerPlayer !== 0 && rules.honbaValuePerPlayer !== 100)
    throw new Error('Njord requires standard honba payments');
  return {
    ...rulesets.get('Tenhou')!,
    title: 'Pantheon event',
    startPoints: rules.startPoints,
    goalPoints: rules.goalPoints,
    oka: rules.oka,
    equalizeUma: rules.equalizeUma,
    uma: [
      rules.uma?.place1 ?? 0,
      rules.uma?.place2 ?? 0,
      rules.uma?.place3 ?? 0,
      rules.uma?.place4 ?? 0,
    ],
    playAdditionalRounds: false,
    riichiGoesToWinner: rules.riichiGoesToWinner,
    tonpuusen: rules.tonpuusen,
    atamahane: rules.withAtamahane,
    tobi: rules.withTobi,
    kazoeYakuman: rules.withKazoe,
    kiriageMangan: rules.withKiriageMangan,
    kuitan: rules.withKuitan,
    akadora: rules.withAkadora,
    turnDuration: rules.turnDuration,
    disableDoraHighlights: rules.disableDoraHighlights === true,
    disableWaitPopups: rules.disableWaitPopups === true,
    delayedKanDora: rules.delayedKanDora === true,
    agariyame: rules.withLeadingDealerGameOver,
    stackingYakumans: rules.withMultiYakumans,
    nagashiMangan: rules.withNagashiMangan,
  };
}
