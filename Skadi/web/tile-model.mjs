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

// Source dimensions are physical millimetres. Keep the existing table scale.
import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
export const dimensions = JSON.parse(
  await readFile(new URL('../assets/models/tile-dimensions.json', import.meta.url), 'utf8')
);
const unit = dimensions.worldWidth / dimensions.widthMm;
export const size = [dimensions.lengthMm, dimensions.thicknessMm, dimensions.widthMm].map(
  (mm) => mm * unit
);
export const radius = dimensions.roundingMm * unit;
export function rustDimensions() {
  return (
    Object.entries({
      LENGTH: size[0],
      THICKNESS: size[1],
      WIDTH: size[2],
      RADIUS: radius,
      INK_INSET: dimensions.inkInsetMm * unit,
      GAP: dimensions.gapMm * unit,
    })
      .map(([name, value]) => `pub const ${name}: f32 = ${value}_f64 as f32;`)
      .join('\n') + '\n'
  );
}
const normalize = (v) => {
  const length = Math.hypot(...v);
  return v.map((n) => n / length);
};
const mix = (a, b, t) => a.map((n, i) => n + (b[i] - n) * t);
export function tileModel() {
  const half = size.map((n) => n / 2);
  const core = half.map((n) => n - radius);
  // Three segments per 45 degrees give a smooth 1.25 mm bevel without a dense mesh.
  const samples = (axis) => {
    const positive = Array.from(
      { length: 4 },
      (_, i) => core[axis] + radius * Math.tan((i * Math.PI) / 12)
    );
    return [...positive.map((n) => -n).reverse(), ...positive];
  };
  const parts = [[], []];
  const seam = -size[1] / 4;
  const clip = (polygon, front) => {
    const result = [];
    for (let i = 0; i < polygon.length; i++) {
      const a = polygon[i],
        b = polygon[(i + 1) % polygon.length];
      const inside = (p) => (front ? p.p[1] >= seam : p.p[1] <= seam);
      if (inside(a)) result.push(a);
      if (inside(a) !== inside(b)) {
        const t = (seam - a.p[1]) / (b.p[1] - a.p[1]);
        result.push({ p: mix(a.p, b.p, t), n: normalize(mix(a.n, b.n, t)) });
      }
    }
    return result;
  };
  for (let axis = 0; axis < 3; axis++)
    for (const sign of [-1, 1]) {
      const u = (axis + 1) % 3,
        v = (axis + 2) % 3;
      const us = samples(u),
        vs = samples(v);
      const point = (a, b) => {
        const p = [0, 0, 0];
        p[axis] = half[axis] * sign;
        p[u] = a;
        p[v] = b;
        const c = p.map((n, i) => Math.max(-core[i], Math.min(core[i], n)));
        const n = normalize(p.map((value, i) => value - c[i]));
        return { p: c.map((value, i) => value + n[i] * radius), n };
      };
      for (let a = 0; a < us.length - 1; a++)
        for (let b = 0; b < vs.length - 1; b++) {
          const quad = [
            point(us[a], vs[b]),
            point(us[a + 1], vs[b]),
            point(us[a + 1], vs[b + 1]),
            point(us[a], vs[b + 1]),
          ];
          if (sign < 0) quad.reverse();
          for (const triangle of [
            [quad[0], quad[1], quad[2]],
            [quad[0], quad[2], quad[3]],
          ]) {
            for (let part = 0; part < 2; part++) {
              const polygon = clip(triangle, part === 0);
              for (let i = 1; i < polygon.length - 1; i++)
                parts[part].push(polygon[0], polygon[i], polygon[i + 1]);
            }
          }
        }
    }
  const chunks = [],
    views = [],
    accessors = [],
    primitives = [];
  let offset = 0;
  const accessor = (values, type) => {
    const data = Buffer.alloc(values.length * 4);
    values.forEach((value, i) => data.writeFloatLE(value, i * 4));
    chunks.push(data);
    views.push({ buffer: 0, byteOffset: offset, byteLength: data.length });
    offset += data.length;
    accessors.push({
      bufferView: views.length - 1,
      componentType: 5126,
      count: values.length / 3,
      type,
      min: [0, 1, 2].map((axis) => Math.min(...values.filter((_, i) => i % 3 === axis))),
      max: [0, 1, 2].map((axis) => Math.max(...values.filter((_, i) => i % 3 === axis))),
    });
    return accessors.length - 1;
  };
  for (const vertices of parts)
    primitives.push({
      attributes: {
        POSITION: accessor(
          vertices.flatMap((vertex) => vertex.p),
          'VEC3'
        ),
        NORMAL: accessor(
          vertices.flatMap((vertex) => vertex.n),
          'VEC3'
        ),
      },
    });
  const json = Buffer.from(
    JSON.stringify({
      asset: { version: '2.0', generator: 'Skadi physical rounded tile' },
      scene: 0,
      scenes: [{ nodes: [0] }],
      nodes: [{ mesh: 0 }],
      meshes: [{ primitives }],
      buffers: [{ byteLength: offset }],
      bufferViews: views,
      accessors,
      extras: { dimensionsMm: dimensions, bevelSegments: 6 },
    })
  );
  const content = Buffer.concat([json, Buffer.alloc((4 - (json.length % 4)) % 4, 32)]);
  const header = Buffer.alloc(20),
    binHeader = Buffer.alloc(8);
  header.writeUInt32LE(0x46546c67, 0);
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(28 + content.length + offset, 8);
  header.writeUInt32LE(content.length, 12);
  header.writeUInt32LE(0x4e4f534a, 16);
  binHeader.writeUInt32LE(offset, 0);
  binHeader.writeUInt32LE(0x004e4942, 4);
  return Buffer.concat([header, content, binHeader, ...chunks]);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await writeFile(new URL('../assets/models/tile.glb', import.meta.url), tileModel());
