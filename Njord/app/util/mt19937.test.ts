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

import { MT19937 } from './mt19937';
import fixture from './testdata/tenhou-wall.json';

it('matches Tenhou’s complete published 288-word source stream', () => {
  const bytes = Buffer.from(fixture.seed, 'base64');
  const random = new MT19937(
    Uint32Array.from({ length: 624 }, (_, i) => bytes.readUInt32LE(i * 4))
  );
  expect(Array.from({ length: 288 }, () => random.nextUint32())).toEqual(fixture.src);
});

it('matches the reference C program through the second batch of MT output', () => {
  // mt19937ar.c's main uses this seed to print 1000 outputs of genrand_int32().
  const random = new MT19937(Uint32Array.of(0x123, 0x234, 0x345, 0x456));
  const outputs = Array.from({ length: 1000 }, () => random.nextUint32());
  expect(outputs.slice(0, 10)).toEqual([
    1067595299, 955945823, 477289528, 4107218783, 4228976476, 3344332714, 3355579695, 227628506,
    810200273, 2591290167,
  ]);
  expect(outputs.slice(620, 630)).toEqual([
    318974657, 3146202484, 853571438, 144400272, 3768408841, 782634401, 2161109003, 570039522,
    1886241521, 14249488,
  ]);
  expect(outputs.slice(990)).toEqual([
    988064871, 3515461600, 4089077232, 2225147448, 1249609188, 2643151863, 3896204135, 2416995901,
    1397735321, 3460025646,
  ]);
});

it('rejects an empty initialization array', () => {
  expect(() => new MT19937(new Uint32Array())).toThrow('nonempty seed');
});
