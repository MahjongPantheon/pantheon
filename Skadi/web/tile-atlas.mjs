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

// Deterministic sprite composition: every mark comes from the original atlas.
import { readFile } from 'node:fs/promises';
import { inflateSync } from 'node:zlib';
export const spec = JSON.parse(
  await readFile(new URL('../artwork/tile-atlas.json', import.meta.url), 'utf8')
);
export const originalUrl = new URL('../assets/tiles/tile-values-original.avif', import.meta.url);
export const alignedUrl = new URL('../assets/tiles/tile-values-aligned.avif', import.meta.url);
export const warlockUrl = new URL('../assets/tiles/tile-values-warlock.avif', import.meta.url);
export function frame(index) {
  const [w, h] = spec.cell,
    p = spec.padding;
  return [
    (index % spec.columns) * (w + 2 * p) + p,
    Math.floor(index / spec.columns) * (h + 2 * p) + p,
    w,
    h,
  ];
}
// The authored atlases are noninterlaced, 8-bit RGBA PNGs. This small build/
// test reader preserves their exact straight-alpha bytes for source verification.
export function rgba(png) {
  if (png.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a') throw new Error('PNG required');
  const width = png.readUInt32BE(16),
    height = png.readUInt32BE(20);
  if (png[24] !== 8 || png[25] !== 6 || png[28] !== 0)
    throw new Error('Noninterlaced RGBA8 required');
  const chunks = [];
  for (let offset = 8; offset < png.length;) {
    const length = png.readUInt32BE(offset),
      type = png.toString('ascii', offset + 4, offset + 8);
    if (type === 'IDAT') chunks.push(png.subarray(offset + 8, offset + 8 + length));
    offset += length + 12;
  }
  const raw = inflateSync(Buffer.concat(chunks)),
    stride = width * 4,
    pixels = Buffer.alloc(width * height * 4);
  const paeth = (a, b, c) => {
    const p = a + b - c,
      pa = Math.abs(p - a),
      pb = Math.abs(p - b),
      pc = Math.abs(p - c);
    return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
  };
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    if (filter > 4) throw new Error('Invalid PNG filter');
    for (let x = 0; x < stride; x++) {
      const target = y * stride + x,
        a = x >= 4 ? pixels[target - 4] : 0,
        b = y ? pixels[target - stride] : 0,
        c = y && x >= 4 ? pixels[target - stride - 4] : 0;
      const prediction =
        filter === 0
          ? 0
          : filter === 1
            ? a
            : filter === 2
              ? b
              : filter === 3
                ? Math.floor((a + b) / 2)
                : paeth(a, b, c);
      pixels[target] = (raw[y * (stride + 1) + 1 + x] + prediction) & 255;
    }
  }
  return { width, height, pixels };
}
export function cropPixels(image, [x, y, w, h]) {
  const out = Buffer.alloc(w * h * 4);
  for (let row = 0; row < h; row++)
    image.pixels.copy(
      out,
      row * w * 4,
      ((y + row) * image.width + x) * 4,
      ((y + row) * image.width + x + w) * 4
    );
  return out;
}
