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

test('photo layout preserves tile identities and uniform component proportions', async () => {
  const { layouts, alignedPng } = await import('../web/aligned-tiles.mjs');
  const { alignedUrl } = await import('../web/tile-atlas.mjs');
  const original = await readFile(originalUrl),
    built = alignedPng(original);
  assert.deepEqual(
    await readFile(alignedUrl),
    built,
    'Regenerate with node web/aligned-tiles.mjs --write'
  );
  const values = layouts(),
    image = rgba(built);
  assert.equal(values.length, 34);
  for (let kind = 0; kind < 34; kind++) {
    const pixels = cropPixels(image, frame(kind));
    assert.equal(
      pixels.some((value, index) => index % 4 === 3 && value > 0),
      kind !== 31,
      spec.frames[kind].name
    );
    for (const { sourceKind, source, destination } of values[kind]) {
      assert.ok(sourceKind >= 0 && sourceKind < 34);
      const [x, y, w, h] = source,
        [dx, dy, dw, dh] = destination;
      assert.ok(x >= 0 && y >= 0 && x + w <= 200 && y + h <= 300);
      assert.ok(dx >= 0 && dy >= 0 && dx + dw <= 200 + 1e-8 && dy + dh <= 300 + 1e-8);
      assert.ok(Math.abs(dw / w - dh / h) < 1e-10, 'Existing marks must not stretch');
    }
  }
  for (let kind = 9; kind <= 17; kind++) assert.equal(values[kind].length, kind - 8, 'Pin count');
  assert.equal(
    values[14][0].destination[2],
    values[15][0].destination[2],
    'Six/seven pin share circle size'
  );
  assert.deepEqual(
    values.slice(0, 9).map((parts) => parts[1].destination),
    Array(9).fill(values[0][1].destination),
    'Shared 萬 baseline'
  );
  for (const parts of values.slice(0, 9))
    assert.ok(Math.abs(parts[0].destination[1] - 12) < 1e-10, 'Shared numeral top edge');
});
