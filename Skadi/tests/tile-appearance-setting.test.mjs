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

test('model and discard preferences default safely, persist and retain session values without storage', async () => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const values = new Map([
    ['skadi.tileModel', 'invalid'],
    ['skadi.sloppyDiscard', 'invalid'],
  ]);
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: (key) => values.get(key), setItem: (key, value) => values.set(key, value) },
  });
  try {
    const prefs = await import('../app/gui/settings/tileAppearance.ts');
    assert.equal(prefs.tileModel(), 'rounded');
    assert.equal(prefs.sloppyDiscard(), true);
    let changes = 0;
    const stop = prefs.onTileAppearance(() => changes++);
    prefs.setTileModel('sharp');
    prefs.setSloppyDiscard(false);
    assert.equal(values.get('skadi.tileModel'), 'sharp');
    assert.equal(values.get('skadi.sloppyDiscard'), 'false');
    assert.equal(prefs.tileModel(), 'sharp');
    assert.equal(prefs.sloppyDiscard(), false);
    assert.equal(changes, 2);
    prefs.setTileModel('invalid');
    assert.equal(changes, 2);
    stop();
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      get() {
        throw new Error('Unavailable');
      },
    });
    prefs.setTileModel('rounded');
    prefs.setSloppyDiscard(true);
    assert.equal(prefs.tileModel(), 'rounded');
    assert.equal(prefs.sloppyDiscard(), true);
    assert.equal(changes, 2);
  } finally {
    if (descriptor) Object.defineProperty(globalThis, 'localStorage', descriptor);
    else delete globalThis.localStorage;
  }
});
