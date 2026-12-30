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
import {
  spec,
  frame,
  rgba,
  cropPixels,
  originalUrl,
  alignedUrl,
  warlockUrl,
} from '../web/tile-atlas.mjs';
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

test('all tile styles use fingerprinted AVIF atlases without retained runtime PNGs', async () => {
  const encodings = JSON.parse(
    await readFile(new URL('../artwork/tile-encodings.json', import.meta.url), 'utf8')
  );
  assert.equal(spec.frames.length, 34);
  for (const [style, url] of [
    ['original', originalUrl],
    ['aligned', alignedUrl],
    ['warlock', warlockUrl],
  ]) {
    const bytes = await readFile(url);
    assert.equal(bytes.toString('ascii', 4, 12), 'ftypavif');
    assert.equal(
      createHash('sha256').update(bytes).digest('hex'),
      encodings[style].avifSha256,
      style
    );
    assert.deepEqual(encodings[style].encoderArgs, [
      '-j',
      '2',
      '-d',
      '10',
      '-y',
      '422',
      '--min',
      '24',
      '--max',
      '24',
      '--minalpha',
      '24',
      '--maxalpha',
      '24',
    ]);
  }
  assert.equal(
    (await readdir(new URL('../assets/tiles/', import.meta.url))).some((name) =>
      name.endsWith('.png')
    ),
    false
  );
  const files = await readdir(new URL('../assets/', import.meta.url));
  assert.equal(
    files.some((name) =>
      /^(MAN_|PIN_|SOU_|TON\.|NAN\.|SHA\.|PEI\.|HAKU\.|HATSU\.|CHUN\.)/.test(name)
    ),
    false
  );
});

for (const [style, source] of [
  ['aligned', vectorAtlasUrl],
  ['warlock', new URL('../artwork/tile-values-warlock.svg', import.meta.url)],
]) {
  test(`${style} game atlas comes from the current edited SVG`, async () => {
    const encodings = JSON.parse(
      await readFile(new URL('../artwork/tile-encodings.json', import.meta.url), 'utf8')
    );
    const png = vectorAtlasPng(await readFile(source, 'utf8'));
    assert.equal(
      createHash('sha256').update(png).digest('hex'),
      encodings[style].sourceSha256,
      'Export the edited SVG and run web/compress-tile-atlas.mjs before committing'
    );
  });
}
