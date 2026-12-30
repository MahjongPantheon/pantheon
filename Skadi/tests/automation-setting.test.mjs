/* This file is part of Pantheon. SPDX-License-Identifier: GPL-3.0-or-later */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  initialAutomation,
  nextRoundAutomation,
  saveDrawDiscard,
} from '../app/backend/util/automation.ts';

test('automatic winning keeps the current game choice and starts every new game off', () => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const values = new Map([['skadi.keepAutomaticWin', 'true']]);
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: (key) => values.get(key), setItem: (key, value) => values.set(key, value) },
  });
  try {
    assert.equal(initialAutomation().win, false);
    saveDrawDiscard(true);
    assert.equal(initialAutomation().drawDiscard, true);
    assert.equal(initialAutomation().win, false);
    const active = { sortHand: false, passMelds: true, win: true, drawDiscard: true };
    assert.deepEqual(nextRoundAutomation(active), {
      sortHand: true,
      passMelds: false,
      win: true,
      drawDiscard: true,
    });
    assert.equal(nextRoundAutomation({ ...active, win: false }).win, false);
    assert.equal(nextRoundAutomation({ ...active, keepWin: false }).win, true);
    assert.equal(nextRoundAutomation(active, true).win, false);
    assert.equal(initialAutomation().win, false);
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      get() {
        throw new Error('Unavailable');
      },
    });
    assert.equal(nextRoundAutomation(active).win, true);
    assert.equal(initialAutomation().win, false);
    assert.equal(initialAutomation().drawDiscard, false);
  } finally {
    if (descriptor) Object.defineProperty(globalThis, 'localStorage', descriptor);
    else delete globalThis.localStorage;
  }
});
