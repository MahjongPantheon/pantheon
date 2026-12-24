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

import { RulesetConfig } from 'tsclients/proto/atoms.pb.js';
import { turnDuration } from '../../../Common/onlineRules.js';

/** The online engine supports these game rules; rating settings remain event-owned. */
export function normalizePantheonRules(rules: RulesetConfig): RulesetConfig {
  if (
    !Number.isSafeInteger(rules.startPoints) ||
    rules.startPoints <= 0 ||
    rules.startPoints % 100 !== 0
  )
    throw new Error('Starting points must be a positive multiple of 100');
  if (!turnDuration(rules.turnDuration)) throw new Error('Invalid turn duration');
  if (rules.withSanma) throw new Error('Njord currently requires four players');
  return {
    ...rules,
    playAdditionalRounds: false,
    honbaValuePerPlayer: 100,
    withNagashiMangan: false,
  };
}
