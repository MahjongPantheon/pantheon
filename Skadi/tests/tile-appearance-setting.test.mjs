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

test('tile appearance preferences default safely, persist and retain session values without storage', async () => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const values = new Map([
    ['skadi.tileModel', 'invalid'],
    ['skadi.sloppyDiscard', 'invalid'],
    ['skadi.tileLabels', 'invalid'],
    ['skadi.fullDoraHighlight', 'invalid'],
  ]);
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: (key) => values.get(key), setItem: (key, value) => values.set(key, value) },
  });
  try {
    const prefs = await import('../app/gui/settings/tileAppearance.ts');
    assert.equal(prefs.tileModel(), 'rounded');
    assert.equal(prefs.sloppyDiscard(), true);
    assert.equal(prefs.tileLabels(), false);
    assert.equal(prefs.fullDoraHighlight(), false);
    let changes = 0;
    const stop = prefs.onTileAppearance(() => changes++);
    prefs.setTileModel('sharp');
    prefs.setSloppyDiscard(false);
    prefs.setTileLabels(true);
    prefs.setFullDoraHighlight(true);
    assert.equal(values.get('skadi.tileModel'), 'sharp');
    assert.equal(values.get('skadi.sloppyDiscard'), 'false');
    assert.equal(values.get('skadi.tileLabels'), 'true');
    assert.equal(values.get('skadi.fullDoraHighlight'), 'true');
    assert.equal(prefs.tileModel(), 'sharp');
    assert.equal(prefs.sloppyDiscard(), false);
    assert.equal(prefs.tileLabels(), true);
    assert.equal(prefs.fullDoraHighlight(), true);
    assert.equal(changes, 4);
    prefs.setTileModel('invalid');
    prefs.setTileLabels('invalid');
    prefs.setFullDoraHighlight('invalid');
    assert.equal(changes, 4);
    stop();
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      get() {
        throw new Error('Unavailable');
      },
    });
    prefs.setTileModel('rounded');
    prefs.setSloppyDiscard(true);
    prefs.setTileLabels(false);
    prefs.setFullDoraHighlight(false);
    assert.equal(prefs.tileModel(), 'rounded');
    assert.equal(prefs.sloppyDiscard(), true);
    assert.equal(prefs.tileLabels(), false);
    assert.equal(prefs.fullDoraHighlight(), false);
    assert.equal(changes, 4);
  } finally {
    if (descriptor) Object.defineProperty(globalThis, 'localStorage', descriptor);
    else delete globalThis.localStorage;
  }
});
