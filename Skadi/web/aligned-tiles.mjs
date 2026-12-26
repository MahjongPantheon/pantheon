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

// Reposition source sprites on a regular grid inspired by the tile photograph.
import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { Resvg } from '@resvg/resvg-js';
import { spec, frame, originalUrl, alignedUrl } from './tile-atlas.mjs';
const contain = (source, [x, y, w, h]) => {
  const scale = Math.min(w / source[2], h / source[3]),
    dw = source[2] * scale,
    dh = source[3] * scale;
  return [x + (w - dw) / 2, y + (h - dh) / 2, dw, dh];
};
export function layouts() {
  const values = Array.from({ length: 34 }, () => []);
  const part = (kind, sourceKind, source, destination) =>
    values[kind].push({ sourceKind, source, destination: contain(source, destination) });
  // Numerals keep one font scale and align their top edges, as in the photo.
  // Every lower 萬 component has one position and scale across the suit.
  for (let kind = 0; kind < 9; kind++) {
    const [x0, y0, x1, y1] = spec.frames[kind].numberBounds;
    const scale = 176 / 170,
      w = x1 - x0,
      h = y1 - y0;
    part(kind, kind, [x0, y0, w, h], [(200 - w * scale) / 2, 12, w * scale, h * scale]);
    part(kind, kind, [20, 131, 160, 140], [4, 126, 192, 168]);
  }
  // Ordinary circles reuse one black and one red source motif. Dense patterns
  // share a 64-pixel diameter, including six- and seven-pin.
  part(9, 9, [9, 63, 177, 175], [15, 66, 170, 168]);
  const pins = [
    {
      size: 100,
      points: [
        [100, 62, 0],
        [100, 238, 0],
      ],
    },
    {
      size: 80,
      points: [
        [48, 52, 0],
        [100, 150, 1],
        [152, 248, 0],
      ],
    },
    {
      size: 76,
      points: [
        [48, 50, 0],
        [152, 50, 0],
        [48, 250, 0],
        [152, 250, 0],
      ],
    },
    {
      size: 68,
      points: [
        [44, 46, 0],
        [156, 46, 0],
        [100, 150, 1],
        [44, 254, 0],
        [156, 254, 0],
      ],
    },
    {
      size: 64,
      points: [
        ...[
          [50, 44],
          [150, 44],
        ].map((p) => [...p, 0]),
        ...[
          [50, 150],
          [150, 150],
          [50, 256],
          [150, 256],
        ].map((p) => [...p, 1]),
      ],
    },
    {
      size: 64,
      points: [
        [34, 44, 0],
        [100, 82, 0],
        [166, 120, 0],
        [50, 190, 1],
        [150, 190, 1],
        [50, 256, 1],
        [150, 256, 1],
      ],
    },
    {
      size: 64,
      points: Array.from({ length: 4 }, (_, row) => 44 + (row * 212) / 3).flatMap((y, row) =>
        [50, 150].map((x) => [x, y, row >= 2 ? 1 : 0])
      ),
    },
    {
      size: 64,
      points: [44, 150, 256].flatMap((y, row) =>
        [34, 100, 166].map((x) => [x, y, row === 1 ? 1 : 0])
      ),
    },
  ];
  pins.forEach(({ size, points }, index) =>
    points.forEach(([x, y, red]) =>
      part(10 + index, 14, [24, red ? 120 : 31, 73, 73], [x - size / 2, y - size / 2, size, size])
    )
  );
  // Long bamboo stems (2–6), short stems (7/9), the two compound eights and
  // the bird keep their authored outlines. Only their uniform scale/position changes.
  part(18, 18, [19, 35, 166, 230], [12, 28, 176, 244]);
  const long = (kind, x, y, red = false) =>
    part(kind, red ? 22 : 19, red ? [75, 99, 52, 110] : [71, 38, 54, 110], [
      x - 27,
      y - 55,
      54,
      110,
    ]);
  [
    [100, 67],
    [100, 233],
  ].forEach(([x, y]) => long(19, x, y));
  [
    [100, 67],
    [45, 233],
    [155, 233],
  ].forEach(([x, y]) => long(20, x, y));
  for (const kind of [21, 22])
    for (const y of [67, 233]) for (const x of [45, 155]) long(kind, x, y);
  long(22, 100, 150, true);
  for (const y of [67, 233]) for (const x of [42, 100, 158]) long(23, x, y);
  const short = (kind, x, y, red = false) =>
    part(kind, 26, [red ? 79 : 26, 31, 44, 78], [x - 22, y - 39, 44, 78]);
  short(24, 100, 47, true);
  for (const y of [153, 249]) for (const x of [45, 100, 155]) short(24, x, y);
  part(25, 25, [15, 30, 170, 116], [12, 12, 176, 120]);
  part(25, 25, [15, 155, 170, 116], [12, 168, 176, 120]);
  for (const y of [51, 150, 249]) for (const x of [45, 100, 155]) short(26, x, y, x === 100);
  for (let kind = 27; kind < 34; kind++) {
    const b = spec.frames[kind].bounds;
    if (b) part(kind, kind, [b[0], b[1], b[2] - b[0], b[3] - b[1]], [2, 12, 196, 276]);
  }
  return values;
}
export function alignedSvg(original) {
  const width = spec.columns * (spec.cell[0] + spec.padding * 2),
    height = spec.rows * (spec.cell[1] + spec.padding * 2);
  const parts = [];
  let index = 0;
  layouts().forEach((value, kind) =>
    value.forEach(({ sourceKind, source, destination }) => {
      const [cellX, cellY] = frame(kind),
        [sourceX, sourceY] = frame(sourceKind);
      const [sx, sy, sw, sh] = source,
        [dx, dy, dw, dh] = destination;
      const scale = dw / sw;
      if (Math.abs(scale - dh / sh) > 1e-10) throw new Error('Tile components must not stretch');
      const id = 'part' + index++;
      const x = cellX + dx,
        y = cellY + dy;
      parts.push(
        `<clipPath id="${id}"><rect x="${x}" y="${y}" width="${dw}" height="${dh}"/></clipPath><g clip-path="url(#${id})"><use href="#original" transform="translate(${x - (sourceX + sx) * scale} ${y - (sourceY + sy) * scale}) scale(${scale})"/></g>`
      );
    })
  );
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><defs><image id="original" width="${width}" height="${height}" href="data:image/png;base64,${original.toString('base64')}"/></defs>${parts.join('')}</svg>`;
}
export function alignedPng(original) {
  return new Resvg(alignedSvg(original), { font: { loadSystemFonts: false } }).render().asPng();
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv[2] !== '--write') throw new Error('Use --write to regenerate the aligned atlas');
  await writeFile(alignedUrl, alignedPng(await readFile(originalUrl)));
}
