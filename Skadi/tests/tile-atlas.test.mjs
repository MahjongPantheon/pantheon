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
import { vectorAtlasPng, vectorAtlasUrl } from '../web/export-vector-tiles.mjs';

test('editable vector atlas exports all tile values without guides, background or padding ink', async () => {
  const source = await readFile(vectorAtlasUrl, 'utf8');
  assert.doesNotMatch(source, /<(?:[\w.-]+:)?(?:image|use|script|foreignObject)\b/i);
  assert.doesNotMatch(source, /data:image/);
  assert.equal((source.match(/data-kind="\d+"/g) ?? []).length, 34);
  const image = rgba(vectorAtlasPng(source));
  for (let kind = 0; kind < 40; kind++) {
    const bytes = cropPixels(image, frame(kind));
    assert.equal(
      bytes.some((value, index) => index % 4 === 3 && value > 0),
      kind < 34 && kind !== 31,
      spec.frames[kind]?.name ?? 'Unused cell'
    );
  }
  for (let y = 0; y < image.height; y++) {
    for (let x = 0; x < image.width; x++) {
      if (x % 232 < 16 || x % 232 >= 216 || y % 332 < 16 || y % 332 >= 316)
        assert.equal(image.pixels[(y * image.width + x) * 4 + 3], 0, 'Padding remains transparent');
    }
  }
});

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

test('photo spacing keeps larger sparse circles and slight overlaps in dense patterns', async () => {
  const { layouts } = await import('../web/aligned-tiles.mjs');
  const values = layouts();
  const diameter = (kind) => values[kind][0].destination[2];
  for (let kind = 9; kind < 14; kind++)
    assert.ok(diameter(kind) > diameter(kind + 1), 'Sparse pin patterns use larger circles');
  for (const [kind, pairs] of [
    [
      11,
      [
        [0, 1],
        [1, 2],
      ],
    ],
    [
      12,
      [
        [0, 1],
        [2, 3],
      ],
    ],
    [
      13,
      [
        [0, 2],
        [1, 2],
        [2, 3],
        [2, 4],
      ],
    ],
    [
      15,
      [
        [0, 1],
        [1, 2],
        [3, 5],
        [4, 6],
      ],
    ],
    [
      16,
      [
        [0, 2],
        [2, 4],
        [4, 6],
      ],
    ],
    [
      17,
      [
        [0, 1],
        [1, 2],
      ],
    ],
  ]) {
    for (const [first, second] of pairs) {
      const [x, y, w, h] = values[kind][first].destination;
      const [nx, ny, nw, nh] = values[kind][second].destination;
      const contact = Math.hypot(nx + nw / 2 - x - w / 2, ny + nh / 2 - y - h / 2) / ((w + nw) / 2);
      assert.ok(contact > 0.82 && contact < 1, `${spec.frames[kind].name}: gentle circle overlap`);
    }
  }
  for (const kind of [19, 20, 21, 22, 23, 24, 26])
    assert.equal(values[kind].length, kind - 17, 'Bamboo count survives dense placement');
  const top = values[19][0].destination,
    bottom = values[19][1].destination;
  const gap = bottom[1] - top[1] - top[3];
  assert.ok(gap >= 0 && gap < top[3] * 0.1, 'Long bamboo rows nearly touch');
  const first = values[26][0].destination,
    next = values[26][3].destination;
  const overlap = first[1] + first[3] - next[1];
  assert.ok(overlap > 0 && overlap < first[3] * 0.15, 'Nine-sou rows overlap a little');
});
