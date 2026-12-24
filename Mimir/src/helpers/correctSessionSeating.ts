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

import { RoundEntity } from '../entities/Round.entity.js';
import { RulesetEntity } from '../entities/Ruleset.entity.js';
import { SessionStateEntity } from '../entities/SessionState.entity.js';
import { SessionState } from './SessionState.js';
import { checkRiichiPoints } from './roundValidation.js';

/** Calculate before touching managed entities. Outcome participants remain unchanged. */
export function correctSessionSeating(
  ruleset: RulesetEntity,
  current: SessionStateEntity,
  rounds: RoundEntity[],
  playerIds: number[]
) {
  const original = rounds.map((round) => {
    if (!round.lastSessionState) throw new Error('Round has no saved session state');
    return round.lastSessionState.clone();
  });
  const final = current.clone();
  const initial = (original[0] ?? final).clone();
  initial.playerIds = [...playerIds];
  const state = new SessionState(ruleset, playerIds, initial);
  const snapshots: SessionStateEntity[] = [];
  for (const [index, round] of rounds.entries()) {
    if (state.isFinished()) throw new Error('Corrected history reaches the ending condition');
    snapshots.push(state.state.clone());
    checkRiichiPoints(ruleset, state.getScores(), round);
    state.update(round);
    // Timer decisions were made when each hand was recorded. Never consult today's
    // clock, event timer (which may have restarted), or subsequently added extra time.
    const after = original[index + 1] ?? final;
    state.state.lastHandStarted = after.lastHandStarted;
    state.state.prematurelyFinished = after.prematurelyFinished;
  }
  if (state.isFinished()) throw new Error('Corrected history reaches the ending condition');
  return { state: state.state, snapshots };
}
