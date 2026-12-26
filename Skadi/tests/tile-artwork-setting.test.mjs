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

test('tile artwork validates, persists, notifies and survives unavailable storage', async () => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const values = new Map([['skadi.tileArtwork', 'invalid']]);
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: (key) => values.get(key), setItem: (key, value) => values.set(key, value) },
  });
  try {
    const prefs = await import('../app/gui/settings/tileArtwork.ts');
    assert.equal(prefs.tileArtwork(), 'original');
    let notifications = 0;
    const stop = prefs.onTileArtwork(() => notifications++);
    prefs.setTileArtwork('aligned');
    assert.equal(values.get('skadi.tileArtwork'), 'aligned');
    assert.equal(prefs.tileArtwork(), 'aligned');
    assert.equal(notifications, 1);
    prefs.setTileArtwork('warlock');
    assert.equal(values.get('skadi.tileArtwork'), 'warlock');
    assert.equal(prefs.tileArtwork(), 'warlock');
    assert.equal(notifications, 2);
    prefs.setTileArtwork('unknown');
    assert.equal(notifications, 2);
    stop();
    prefs.setTileArtwork('original');
    assert.equal(notifications, 2);
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      get() {
        throw new Error('Storage unavailable');
      },
    });
    prefs.setTileArtwork('warlock');
    assert.equal(prefs.tileArtwork(), 'warlock');
  } finally {
    if (descriptor) Object.defineProperty(globalThis, 'localStorage', descriptor);
    else delete globalThis.localStorage;
  }
});
