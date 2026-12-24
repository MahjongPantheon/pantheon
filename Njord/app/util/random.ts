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

import { createHash, randomBytes } from 'node:crypto';
import { MT19937 } from './mt19937';

const seedWords = 624;
const seedBytes = seedWords * 4;

function makeSeed(label?: string) {
  let bytes: Buffer;
  if (label === undefined) {
    bytes = randomBytes(seedBytes);
  } else {
    // Development/test labels expand deterministically; production uses OS entropy.
    bytes = Buffer.alloc(seedBytes);
    for (let offset = 0; offset < bytes.length; offset += 64) {
      const counter = Buffer.alloc(4);
      counter.writeUInt32LE(offset / 64);
      createHash('sha512')
        .update('njord-wall-seed-v1\0')
        .update(label)
        .update(counter)
        .digest()
        .copy(bytes, offset);
    }
  }
  return Uint32Array.from({ length: seedWords }, (_, i) => bytes.readUInt32LE(i * 4));
}

/**
 * One generator per session, following Tenhou's mt19937ar-sha512-n288 algorithm.
 * https://tenhou.net/stat/rand/sample_code.txt
 */
export class WallGenerator {
  private readonly random: MT19937;

  constructor(seed?: string | Uint32Array) {
    const words = seed instanceof Uint32Array ? seed : makeSeed(seed);
    if (words.length !== seedWords) throw new Error('Wall seed must contain 624 uint32 words');
    this.random = new MT19937(words);
  }

  next() {
    // Preserve the original Win32 byte order for both MT words and SHA digests.
    const source = Buffer.alloc(288 * 4);
    for (let i = 0; i < 288; i++) source.writeUInt32LE(this.random.nextUint32(), i * 4);
    const random = Buffer.concat(
      Array.from({ length: 9 }, (_, i) =>
        createHash('sha512')
          .update(source.subarray(i * 128, (i + 1) * 128))
          .digest()
      )
    );
    const wall = Array.from({ length: 136 }, (_, id) => id);
    for (let i = 0; i < wall.length - 1; i++) {
      // Match the published modulo mapping, including its tiny modulo bias.
      const j = i + (random.readUInt32LE(i * 4) % (wall.length - i));
      [wall[i], wall[j]] = [wall[j], wall[i]];
    }
    const dice: [number, number] = [
      1 + (random.readUInt32LE(135 * 4) % 6),
      1 + (random.readUInt32LE(136 * 4) % 6),
    ];
    return { wall, dice };
  }
}
