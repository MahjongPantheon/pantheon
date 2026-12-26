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
import { readFile } from 'node:fs/promises';
import { tileModel, size, radius } from '../web/tile-model.mjs';

test('physical tile asset matches its millimetre specification', async () => {
  const bytes = await readFile(new URL('../assets/models/tile.glb', import.meta.url));
  assert.deepEqual(bytes, tileModel(), 'Regenerate with node web/tile-model.mjs');
  const end = 20 + bytes.readUInt32LE(12);
  const gltf = JSON.parse(bytes.subarray(20, end));
  const read = (index) => {
    const accessor = gltf.accessors[index],
      view = gltf.bufferViews[accessor.bufferView];
    return Array.from({ length: accessor.count }, (_, i) =>
      [0, 1, 2].map((axis) => bytes.readFloatLE(end + 8 + view.byteOffset + i * 12 + axis * 4))
    );
  };
  const low = [Infinity, Infinity, Infinity],
    high = [-Infinity, -Infinity, -Infinity];
  let triangles = 0;
  for (const [part, primitive] of gltf.meshes[0].primitives.entries()) {
    const points = read(primitive.attributes.POSITION),
      normals = read(primitive.attributes.NORMAL);
    triangles += points.length / 3;
    for (let i = 0; i < points.length; i++) {
      const p = points[i],
        n = normals[i];
      assert.ok(Math.abs(Math.hypot(...n) - 1) < 1e-6, 'smooth unit normal');
      assert.ok(
        part === 0 ? p[1] >= -size[1] / 4 - 1e-6 : p[1] <= -size[1] / 4 + 1e-6,
        'back seam'
      );
      const core = p.map((v, axis) =>
        Math.max(-size[axis] / 2 + radius, Math.min(size[axis] / 2 - radius, v))
      );
      // Seam intersections lie on chords, at most 0.02 world units inside the bevel.
      const distance = Math.hypot(...p.map((v, axis) => v - core[axis]));
      assert.ok(distance <= radius + 1e-6 && distance >= radius - 0.02, 'rounded surface');
      for (let axis = 0; axis < 3; axis++) {
        low[axis] = Math.min(low[axis], p[axis]);
        high[axis] = Math.max(high[axis], p[axis]);
      }
    }
    for (let i = 0; i < points.length; i += 3) {
      const a = points[i],
        b = points[i + 1].map((v, j) => v - a[j]),
        c = points[i + 2].map((v, j) => v - a[j]);
      const cross = [
        b[1] * c[2] - b[2] * c[1],
        b[2] * c[0] - b[0] * c[2],
        b[0] * c[1] - b[1] * c[0],
      ];
      assert.ok(
        cross.reduce((sum, v, j) => sum + v * normals[i][j], 0) > 0,
        'outward nondegenerate triangles'
      );
    }
  }
  for (let axis = 0; axis < 3; axis++)
    assert.ok(Math.abs(high[axis] - low[axis] - size[axis]) < 1e-6);
  assert.ok(triangles < 800, 'bounded shared mesh; never regenerated during playback');
});
