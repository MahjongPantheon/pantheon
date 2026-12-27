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

import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { test } from 'node:test';

const source = new URL('../src/', import.meta.url);
for (const filename of readdirSync(source).filter((name) => name.endsWith('.vert'))) {
  const fragment = new URL(filename.replace('.vert', '.frag'), source);
  if (!existsSync(fragment)) continue;
  test(`${filename}: vertex attributes do not conflict with uniforms across shader stages`, () => {
    const vertex = readFileSync(new URL(filename, source), 'utf8');
    const pixel = readFileSync(fragment, 'utf8');
    const names = (text, qualifier) =>
      [...text.matchAll(new RegExp(`\\b${qualifier}\\s+\\w+\\s+(\\w+)\\s*;`, 'g'))].map(
        (match) => match[1]
      );
    const uniforms = new Set(names(vertex + '\n' + pixel, 'uniform'));
    assert.deepEqual(
      names(vertex, 'in').filter((name) => uniforms.has(name)),
      []
    );
  });
}
