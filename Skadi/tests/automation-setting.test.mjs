/* This file is part of Pantheon. SPDX-License-Identifier: GPL-3.0-or-later */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  initialAutomation,
  nextRoundAutomation,
  saveKeepWin,
} from '../app/backend/util/automation.ts';

test('winning retention is opt-in, survives rounds and storage failures, and never enables a new match', () => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const values = new Map();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: (key) => values.get(key), setItem: (key, value) => values.set(key, value) },
  });
  try {
    assert.equal(initialAutomation().keepWin, false);
    saveKeepWin(true);
    assert.equal(values.get('skadi.keepAutomaticWin'), 'true');
    assert.equal(initialAutomation().keepWin, true);
    assert.equal(initialAutomation().win, false);
    const active = {
      sortHand: false,
      passMelds: true,
      win: true,
      drawDiscard: true,
      keepWin: true,
    };
    assert.deepEqual(nextRoundAutomation(active), {
      sortHand: true,
      passMelds: false,
      win: true,
      drawDiscard: true,
      keepWin: true,
    });
    assert.equal(nextRoundAutomation({ ...active, keepWin: false }).win, false);
    assert.equal(nextRoundAutomation({ ...active, win: false }).win, false);
    assert.equal(nextRoundAutomation(active, true).win, false);
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      get() {
        throw new Error('Unavailable');
      },
    });
    saveKeepWin(false);
    assert.equal(initialAutomation().keepWin, false);
    saveKeepWin(true);
    assert.equal(initialAutomation().keepWin, true);
    assert.equal(initialAutomation().win, false);
  } finally {
    saveKeepWin(false);
    if (descriptor) Object.defineProperty(globalThis, 'localStorage', descriptor);
    else delete globalThis.localStorage;
  }
});
