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
