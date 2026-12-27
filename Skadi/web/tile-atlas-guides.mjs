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

import { writeFile } from 'node:fs/promises';
import { spec, frame } from './tile-atlas.mjs';

if (process.argv[2] !== '--write') throw new Error('Use --write to regenerate atlas guides');

const [w, h] = spec.cell,
  strideX = w + spec.padding * 2,
  strideY = h + spec.padding * 2,
  width = spec.columns * strideX,
  height = spec.rows * strideY;
const backgrounds = [],
  guides = [];
for (let kind = 0; kind < spec.columns * spec.rows; kind++) {
  const [x, y] = frame(kind),
    left = x - spec.padding,
    top = y - spec.padding;
  backgrounds.push(
    `    <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${kind < spec.frames.length ? '#fffdf5' : '#f1f5f9'}"/>`
  );
  guides.push(`    <g id="cell-${kind}">
      <rect x="${left + 0.5}" y="${top + 0.5}" width="${strideX - 1}" height="${strideY - 1}" fill="none" stroke="#94a3b8" stroke-dasharray="5 5"/>
      <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="#0284c7" stroke-width="2"/>
      <text x="${x}" y="${top + 12}" font-family="monospace" font-size="11" fill="#334155">${String(kind).padStart(2, '0')} ${spec.frames[kind]?.name ?? 'unused'}</text>
    </g>`);
}
for (const [style, title] of [
  ['original', 'Original'],
  ['aligned', 'Photo layout'],
]) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" xmlns:sodipodi="http://sodipodi.sourceforge.net/DTD/sodipodi-0.dtd" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <title>${title} tile atlas — authoring guides</title>
  <desc>Blue borders: ${w} × ${h} artwork cells. Dashed gray borders: ${strideX} × ${strideY} cells including ${spec.padding}px padding. Labels: zero-based tile kind and value. This linked preview is outside the runtime assets.</desc>
  <g id="background" inkscape:groupmode="layer" inkscape:label="Preview background" sodipodi:insensitive="true">
    <rect width="${width}" height="${height}" fill="#e2e8f0"/>
${backgrounds.join('\n')}
  </g>
  <g id="artwork" inkscape:groupmode="layer" inkscape:label="Artwork (linked game AVIF)">
    <image href="../assets/tiles/tile-values-${style}.avif" width="${width}" height="${height}"/>
  </g>
  <g id="guides" inkscape:groupmode="layer" inkscape:label="Guides" sodipodi:insensitive="true">
${guides.join('\n')}
  </g>
</svg>
`;
  await writeFile(new URL(`../artwork/tile-values-${style}.guides.svg`, import.meta.url), svg);
}
