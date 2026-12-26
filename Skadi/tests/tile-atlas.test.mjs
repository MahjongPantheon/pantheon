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
import { spec, frame, rgba, cropPixels, originalUrl, warlockUrl } from '../web/tile-atlas.mjs';
import { vectorAtlasPng, vectorAtlasUrl } from '../web/export-vector-tiles.mjs';

for (const [name, url] of [
  ['FluffyStuff', vectorAtlasUrl],
  ['WarL0ckNet', new URL('../artwork/tile-values-warlock.svg', import.meta.url)],
]) {
  test(`${name} vector atlas exports all values without guides, background or padding ink`, async () => {
    const source = await readFile(url, 'utf8');
    assert.doesNotMatch(source, /<(?:[\w.-]+:)?(?:image|use|script|foreignObject)\b/i);
    assert.doesNotMatch(source, /data:image/);
    // Editors may remove custom group metadata; verify actual cell content below.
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
          assert.equal(
            image.pixels[(y * image.width + x) * 4 + 3],
            0,
            'Padding remains transparent'
          );
      }
    }
  });
}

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

test('aligned game atlas matches the edited SVG export exactly', async () => {
  const { alignedUrl } = await import('../web/tile-atlas.mjs');
  assert.deepEqual(
    await readFile(alignedUrl),
    vectorAtlasPng(await readFile(vectorAtlasUrl, 'utf8')),
    'Regenerate with node web/aligned-tiles.mjs --write'
  );
});

test('WarL0ckNet game atlas matches the edited SVG export exactly', async () => {
  assert.deepEqual(
    await readFile(warlockUrl),
    vectorAtlasPng(
      await readFile(new URL('../artwork/tile-values-warlock.svg', import.meta.url), 'utf8')
    ),
    'Regenerate with node web/export-vector-tiles.mjs assets/tiles/tile-values-warlock.png artwork/tile-values-warlock.svg'
  );
});
