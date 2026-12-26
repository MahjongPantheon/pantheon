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

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { spec, frame, rgba, cropPixels, originalUrl } from '../web/tile-atlas.mjs';

test('one original atlas preserves all 34 source images exactly', async () => {
  const image = rgba(await readFile(originalUrl));
  assert.deepEqual([image.width, image.height], [1856, 1660]);
  assert.equal(spec.frames.length, 34);
  for (const [kind, source] of spec.frames.entries()) {
    const bytes = cropPixels(image, frame(kind));
    assert.equal(createHash('sha256').update(bytes).digest('hex'), source.sha256, source.name);
    const alpha = bytes.filter((_, index) => index % 4 === 3);
    assert.equal(
      alpha.some((value) => value !== 0),
      kind !== 31,
      source.name
    );
  }
  const files = await readdir(new URL('../assets/', import.meta.url));
  assert.equal(
    files.some((name) =>
      /^(MAN_|PIN_|SOU_|TON\.|NAN\.|SHA\.|PEI\.|HAKU\.|HATSU\.|CHUN\.)/.test(name)
    ),
    false
  );
});
