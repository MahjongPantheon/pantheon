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

import { vi } from 'vitest';
import { createHash, randomBytes } from 'node:crypto';
import { WallGenerator } from './random';
import fixture from './testdata/tenhou-wall.json';

vi.mock('node:crypto', { spy: true });
beforeEach(() => vi.clearAllMocks());

const officialSeed = () => {
  const bytes = Buffer.from(fixture.seed, 'base64');
  return Uint32Array.from({ length: 624 }, (_, i) => bytes.readUInt32LE(i * 4));
};

it('matches every physical tile and both dice from Tenhou’s published test vector', () => {
  expect(new WallGenerator(officialSeed()).next()).toEqual({
    wall: fixture.wall,
    dice: fixture.dice,
  });
});

it('continues the session stream across rounds and MT state regeneration', () => {
  const generator = new WallGenerator(officialSeed());
  generator.next();
  // Subsequent rounds calculated with the original mt19937ar.c and the sample's SHA/shuffle.
  for (const [wallSha256, dice] of [
    ['ba290fb41d98d7cf196a819d133968dd81a0b9125a08d74d77e12d4a6f181253', [5, 1]],
    ['49769396ff50a5b90cf568f8b5e0ef5791c6ed357f48711520781868688663d4', [1, 5]],
    ['1eb56be4d609a6d05fdd649d383972bfce446a1c4bde63f9154af8ae873915ba', [5, 2]],
  ] as const) {
    const next = generator.next();
    expect(createHash('sha256').update(Buffer.from(next.wall)).digest('hex')).toBe(wallSha256);
    expect(next.dice).toEqual(dice);
  }
});

it.each(['', 'wall-test', '壁の種'])('reproduces a sequence from a test label: %s', (seed) => {
  const first = new WallGenerator(seed);
  const second = new WallGenerator(seed);
  const walls = [];
  for (let round = 0; round < 6; round++) {
    const next = first.next();
    expect(next).toEqual(second.next());
    expect([...next.wall].sort((a, b) => a - b)).toEqual(
      Array.from({ length: 136 }, (_, id) => id)
    );
    for (const die of next.dice) {
      expect(die).toBeGreaterThanOrEqual(1);
      expect(die).toBeLessThanOrEqual(6);
    }
    walls.push(next.wall);
  }
  expect(new Set(walls.map((wall) => wall.join(','))).size).toBe(6);
});

it('seeds each normal session once with 624 words of OS entropy', () => {
  const generator = new WallGenerator();
  for (let round = 0; round < 4; round++) generator.next();
  expect(randomBytes).toHaveBeenCalledExactlyOnceWith(624 * 4);
  new WallGenerator();
  expect(randomBytes).toHaveBeenCalledTimes(2);
});

it.each([0, 1, 623, 625])('rejects a wall seed of %i words', (length) => {
  expect(() => new WallGenerator(new Uint32Array(length))).toThrow('624 uint32 words');
});
