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

import { eventAssistance } from '../../../../Common/gameAssistance';
import { RulesetConfig, TurnDuration } from 'tsclients/proto/atoms.pb';
import { eventRuleset } from './eventRuleset';

it('copies the supported event rules including disabled red fives', () => {
  const rules = RulesetConfig.initialize({
    startPoints: 40000,
    disableDoraHighlights: true,
    disableWaitPopups: false,
    withAkadora: false,
    tonpuusen: true,
    withLeadingDealerGameOver: true,
    withTobi: true,
    withAtamahane: true,
    withKazoe: true,
    withKiriageMangan: true,
    withKuitan: true,
    turnDuration: TurnDuration.TURN_DURATION_10_3,
  });
  expect(eventRuleset(rules)).toMatchObject({
    startPoints: 40000,
    disableDoraHighlights: true,
    disableWaitPopups: false,
    akadora: false,
    tonpuusen: true,
    agariyame: true,
    tobi: true,
    atamahane: true,
    kazoeYakuman: true,
    kiriageMangan: true,
    kuitan: true,
    turnDuration: TurnDuration.TURN_DURATION_10_3,
    playAdditionalRounds: false,
  });
});

it.each([undefined, false, true])(
  'preserves kan-dora timing through protobuf (%s)',
  (delayedKanDora) => {
    const decoded = RulesetConfig.decode(
      RulesetConfig.encode(RulesetConfig.initialize({ delayedKanDora }))
    );
    expect(eventRuleset(decoded).delayedKanDora).toBe(delayedKanDora === true);
  }
);

it('keeps assistance enabled for old configs and preserves independent optional flags through protobuf', () => {
  expect(eventAssistance(eventRuleset(RulesetConfig.initialize()))).toEqual({
    doraHighlights: true,
    waitPopups: true,
  });
  for (const flags of [
    { disableDoraHighlights: true, disableWaitPopups: false },
    { disableDoraHighlights: false, disableWaitPopups: true },
    { disableDoraHighlights: true, disableWaitPopups: true },
  ]) {
    const decoded = RulesetConfig.decode(RulesetConfig.encode(RulesetConfig.initialize(flags)));
    expect(decoded).toMatchObject(flags);
    expect(eventAssistance(eventRuleset(decoded))).toEqual({
      doraHighlights: !flags.disableDoraHighlights,
      waitPopups: !flags.disableWaitPopups,
    });
  }
});
