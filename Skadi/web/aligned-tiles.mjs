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

// The hand-edited SVG is the source of the aligned game atlas.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { vectorAtlasPng, vectorAtlasUrl } from './export-vector-tiles.mjs';

if (process.argv[2] !== '--write') throw new Error('Use --write to regenerate the aligned atlas');
await mkdir(new URL('../test-results/', import.meta.url), { recursive: true });
await writeFile(
  new URL('../test-results/tile-values-aligned.png', import.meta.url),
  vectorAtlasPng(await readFile(vectorAtlasUrl, 'utf8'))
);
console.log(
  'PNG staged. From the repository root, run node Skadi/web/compress-tile-atlas.mjs aligned Skadi/test-results/tile-values-aligned.png'
);
