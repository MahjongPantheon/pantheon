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

import { readFileSync } from 'node:fs';
import { parseTenhou6 } from '../../../../Common/replay/parse';
import { eventRuleset } from '../mimir/eventRuleset';
import { RulesetConfig } from 'tsclients/proto/atoms.pb';
import { makeNewState } from '../../worker/CurrentState';
import { ReplayRecorder } from './ReplayRecorder';

function recordRound(players: number[], rules = RulesetConfig.initialize()) {
  const round = parseTenhou6(
    JSON.parse(
      readFileSync(
        new URL('../../../../Common/replay/testdata/usual.json', import.meta.url),
        'utf8'
      )
    )
  ).rounds[0];
  const state = makeNewState(players, eventRuleset(rules));
  state.scores = Object.fromEntries(players.map((id, seat) => [id, round.scores[seat]]));
  const hands = Object.fromEntries(players.map((id, seat) => [id, [...round.hands[seat]]]));
  const first = round.events[0];
  if (first.type !== 'draw') throw new Error('Expected initial dealer draw');
  hands[players[first.seat]].push(first.tile);
  const recorder = new ReplayRecorder(players);
  recorder.action({ type: 'handsReady', hands, moveIdx: 0 }, state, round.indicators);
  recorder.result(round.result);
  return recorder.complete('test', state, '2026-12-14T00:00:00Z');
}

it('keeps the numbered practice names in seat order', () => {
  const names = recordRound([1, -3, -1, -2]).players.map((p) => p.name);
  expect(names).toEqual(['Player 1', 'Eidolon 3', 'Eidolon 1', 'Eidolon 2']);
});

it.each([{}, { disableDoraHighlights: true }, { disableWaitPopups: true }])(
  'captures assistance settings in completed recordings: %j',
  (flags) => {
    expect(recordRound([1, 2, 3, 4], RulesetConfig.initialize(flags))).toMatchObject({
      doraHighlights: flags.disableDoraHighlights !== true,
      waitPopups: flags.disableWaitPopups !== true,
    });
  }
);
