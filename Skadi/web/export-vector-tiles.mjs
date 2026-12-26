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

import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { pathToFileURL } from 'node:url';
import { Resvg } from '@resvg/resvg-js';
import { spec, frame } from './tile-atlas.mjs';

export const vectorAtlasUrl = new URL('../artwork/tile-values-fluffystuff.svg', import.meta.url);

export function vectorAtlasPng(source) {
  const end = /<\/(?:[\w.-]+:)?svg>\s*$/;
  const start = /<(?:[\w.-]+:)?svg(?:\s[^>]*)?>/;
  if (!end.test(source) || !start.test(source)) throw new Error('An SVG document is required');
  // Keep the editable SVG intact, but clip the PNG to the game's artwork cells.
  // Transformed editor clips and antialiased edges must not fill atlas padding.
  const cells = spec.frames
    .map((_, kind) => {
      const [x, y, w, h] = frame(kind);
      return `<rect x="${x}" y="${y}" width="${w}" height="${h}"/>`;
    })
    .join('');
  const clipped = source.replace(
    start,
    `$&<defs xmlns="http://www.w3.org/2000/svg"><clipPath id="game-atlas-export-bounds" clipPathUnits="userSpaceOnUse">${cells}</clipPath></defs><g xmlns="http://www.w3.org/2000/svg" clip-path="url(#game-atlas-export-bounds)">`
  );
  const renderer = new Resvg(
    clipped.replace(
      end,
      '</g><style xmlns="http://www.w3.org/2000/svg">#background, #guides { display: none !important; }</style>$&'
    ),
    { font: { loadSystemFonts: false } }
  );
  if (renderer.imagesToResolve().length) throw new Error('Vector artwork must be self-contained');
  const rendered = renderer.render();
  const width = spec.columns * (spec.cell[0] + spec.padding * 2),
    height = spec.rows * (spec.cell[1] + spec.padding * 2);
  if (rendered.width !== width || rendered.height !== height)
    throw new Error(`Keep the atlas page at ${width} × ${height}px`);
  return rendered.asPng();
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = process.argv[2];
  if (!output?.endsWith('.png') || ![3, 4].includes(process.argv.length))
    throw new Error(
      'Usage: node web/export-vector-tiles.mjs path/to/output.png [path/to/source.svg]'
    );
  const png = vectorAtlasPng(await readFile(process.argv[3] ?? vectorAtlasUrl, 'utf8'));
  await mkdir(dirname(output), { recursive: true });
  await writeFile(output, png);
}
