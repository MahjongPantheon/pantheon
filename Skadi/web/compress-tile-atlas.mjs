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

import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { originalUrl, alignedUrl, warlockUrl, rgba } from './tile-atlas.mjs';

// Match the existing character/background encoding and transparent sticker atlases.
export const encoderArgs = [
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
];
const urls = { original: originalUrl, aligned: alignedUrl, warlock: warlockUrl };
export const encodingsUrl = new URL('../artwork/tile-encodings.json', import.meta.url);
const digest = (bytes) => createHash('sha256').update(bytes).digest('hex');

const [style, input] = process.argv.slice(2);
if (!Object.hasOwn(urls, style ?? '') || !input || process.argv.length !== 4)
  throw new Error(
    'Usage: node Skadi/web/compress-tile-atlas.mjs original|aligned|warlock input.png'
  );
const png = await readFile(input);
const image = rgba(png);
if (image.width !== 1856 || image.height !== 1660)
  throw new Error('Keep the atlas at 1856 × 1660px');
const temporary = await mkdtemp(join(tmpdir(), 'skadi-tile-avif-'));
try {
  const source = join(temporary, 'source.png');
  const output = join(temporary, 'atlas.avif');
  await writeFile(source, png);
  await promisify(execFile)('avifenc', [...encoderArgs, source, output]);
  const avif = await readFile(output);
  const encodings = await readFile(encodingsUrl, 'utf8')
    .then(JSON.parse)
    .catch((error) => {
      if (error.code === 'ENOENT') return {};
      throw error;
    });
  encodings[style] = { sourceSha256: digest(png), avifSha256: digest(avif), encoderArgs };
  await writeFile(urls[style], avif);
  await writeFile(encodingsUrl, JSON.stringify(encodings, null, 2) + '\n');
  console.log(
    `${style}: ${png.length} → ${avif.length} bytes (${(100 * (1 - avif.length / png.length)).toFixed(1)}% smaller)`
  );
} finally {
  await rm(temporary, { recursive: true, force: true });
}
