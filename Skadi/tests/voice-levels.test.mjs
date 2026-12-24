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

import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import test from 'node:test';

const assets = new URL('../assets/', import.meta.url);
const levels = JSON.parse(await readFile(new URL('characters/voice-levels.json', assets), 'utf8'));

test('declaration loudness measurements cover the current recordings and retain peak headroom', async () => {
  const files = (await readdir(new URL('characters/', assets), { recursive: true }))
    .filter((name) => /\/(chi|pon|kan|riichi|ron|tsumo)\.mp3$/.test(name))
    .map((name) => 'characters/' + name);
  assert.deepEqual(Object.keys(levels.clips).sort(), files.map((name) => name.slice(0, -4)).sort());
  for (const file of files) {
    const clip = levels.clips[file.slice(0, -4)];
    const hash = createHash('sha256')
      .update(await readFile(new URL(file, assets)))
      .digest('hex');
    assert.equal(clip.sha256, hash, `Remeasure the replaced recording: ${file}`);
    assert.ok(Math.abs(clip.lufs - levels.targetLufs) <= levels.loudnessToleranceLu + 1e-6, file);
    assert.ok(clip.truePeakDbtp <= levels.peakCeilingDbtp, file);
    assert.ok(Number.isInteger(clip.samples) && clip.samples > 0, file);
    assert.ok(Number.isInteger(clip.sampleRate) && clip.sampleRate > 0, file);
    assert.ok(Number.isInteger(clip.channels) && clip.channels > 0, file);
  }
});
