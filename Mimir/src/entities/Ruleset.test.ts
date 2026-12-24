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

import { RulesetEntity } from './Ruleset.entity.js';
import { RulesetConfig, Uma, UmaType } from 'tsclients/proto/atoms.pb.js';

describe('Legacy UMA configuration', () => {
  it.each([
    [
      [36000, 29000, 28000, 27000],
      [12000, -1000, -3000, -8000],
    ],
    [
      [33000, 32000, 31000, 24000],
      [8000, 3000, 1000, -12000],
    ],
    [
      [33000, 32000, 28000, 27000],
      [8000, 4000, -4000, -8000],
    ],
  ])(
    'uses stored complex UMA when the simple table is missing for scores %j',
    (scores, expected) => {
      const ruleset = RulesetEntity.createRuleset('jpmlA');
      ruleset.rules.umaType = UmaType.UMA_TYPE_UMA_SIMPLE;
      delete (ruleset.rules as Partial<RulesetConfig>).uma;
      expect(ruleset.getUma(scores)).toEqual(expected);
    }
  );

  it('keeps explicit simple UMA when complex tables are also stored', () => {
    const ruleset = RulesetEntity.createRuleset('jpmlA');
    ruleset.rules.umaType = UmaType.UMA_TYPE_UMA_SIMPLE;
    ruleset.rules.uma = { place1: 15000, place2: 5000, place3: -5000, place4: -15000 };
    expect(ruleset.getUma([33000, 32000, 28000, 27000])).toEqual([15000, 5000, -5000, -15000]);
  });

  it('restores omitted zero values in a stored simple UMA table before equalizing ties', () => {
    const ruleset = RulesetEntity.createRuleset('ema');
    ruleset.rules.uma = { place1: 15000, place2: 5000, place4: -20000 } as Uma;
    expect(ruleset.getUma([33000, 29000, 29000, 27000])).toEqual([15000, 2500, 2500, -20000]);
    ruleset.rules.uma = {} as Uma;
    expect(ruleset.getUma([33000, 32000, 28000, 27000])).toEqual([0, 0, 0, 0]);
  });

  it('restores omitted zero values in a stored complex UMA table', () => {
    const ruleset = RulesetEntity.createRuleset('jpmlA');
    ruleset.rules.complexUma.otherwise = { place1: 8000, place4: -8000 } as Uma;
    expect(ruleset.getUma([33000, 32000, 28000, 27000])).toEqual([8000, 0, 0, -8000]);
  });
});

describe('Equalize uma', () => {
  const equalizedUma = RulesetEntity.prototype.equalizedUma;

  it('should output zero uma for all equal scores', () => {
    expect(equalizedUma([30000, 30000, 30000, 30000], [15000, 5000, -5000, -15000])).toEqual([
      0, 0, 0, 0,
    ]);
  });
  it('should equalize uma for three equal scores', () => {
    expect(equalizedUma([33000, 29000, 29000, 29000], [15000, 5000, -5000, -15000])).toEqual([
      15000, -5000, -5000, -5000,
    ]);
    expect(equalizedUma([27000, 31000, 31000, 31000], [15000, 5000, -5000, -15000])).toEqual([
      5000, 5000, 5000, -15000,
    ]);
  });
  it('should equalize uma for two equal scores', () => {
    expect(equalizedUma([33000, 33000, 27000, 27000], [15000, 5000, -5000, -15000])).toEqual([
      10000, 10000, -10000, -10000,
    ]);
    expect(equalizedUma([33000, 33000, 29000, 25000], [15000, 5000, -5000, -15000])).toEqual([
      10000, 10000, -5000, -15000,
    ]);
    expect(equalizedUma([33000, 30000, 30000, 27000], [15000, 5000, -5000, -15000])).toEqual([
      15000, 0, 0, -15000,
    ]);
    expect(equalizedUma([33000, 31000, 28000, 28000], [15000, 5000, -5000, -15000])).toEqual([
      15000, 5000, -10000, -10000,
    ]);
  });
  it('should output original uma in case of all different scores', () => {
    expect(equalizedUma([33000, 31000, 29000, 27000], [15000, 5000, -5000, -15000])).toEqual([
      15000, 5000, -5000, -15000,
    ]);
  });
});

describe('Complex uma', () => {
  const complexUma = RulesetEntity.prototype.complexUma;

  const umaDef = {
    3: [12000, -1000, -3000, -8000],
    1: [8000, 3000, 1000, -12000],
    default: [8000, 4000, -4000, -8000],
  };
  it('should output complex uma for three negative scores', () => {
    expect(complexUma([36000, 29000, 28000, 27000], umaDef, 30000)).toEqual(umaDef['3']);
  });
  it('should output complex uma for one negative score', () => {
    expect(complexUma([33000, 32000, 31000, 24000], umaDef, 30000)).toEqual(umaDef['1']);
  });
  it('should output complex uma for two negative scores', () => {
    expect(complexUma([33000, 32000, 28000, 27000], umaDef, 30000)).toEqual(umaDef.default);
  });
  it('should output complex uma for all equal scores', () => {
    expect(complexUma([30000, 30000, 30000, 30000], umaDef, 30000)).toEqual(umaDef.default);
  });
  it('should output complex uma for all negative scores', () => {
    expect(complexUma([29500, 29300, 29200, 29000], umaDef, 30000)).toEqual(umaDef.default);
  });
});

it('preserves the legacy EMA rules and ports the EMA 2025 preset', () => {
  const legacy = RulesetEntity.createRuleset('ema');
  const current = RulesetEntity.createRuleset('ema2025');
  expect(current.baseRuleset).toBe('ema2025');
  expect(current.rules).toEqual({
    ...legacy.rules,
    withKiriageMangan: true,
    chomboCountsAsHand: true,
  });
  expect(legacy.rules).toMatchObject({
    withKiriageMangan: false,
    chomboCountsAsHand: false,
  });
  // Each preset must own its rule arrays and nested configuration.
  current.rules.allowedYaku.length = 0;
  expect(legacy.rules.allowedYaku.length).toBeGreaterThan(0);
});
