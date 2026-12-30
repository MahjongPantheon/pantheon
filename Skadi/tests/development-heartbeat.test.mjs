/* This file is part of Pantheon. SPDX-License-Identifier: GPL-3.0-or-later */

import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import test from 'node:test';
import { developmentHeartbeat } from '../web/development-heartbeat.mjs';

test('server traffic keeps paused browser clocks alive and stops when the server closes', (t) => {
  t.mock.timers.enable({ apis: ['setInterval'] });
  const httpServer = new EventEmitter();
  const messages = [];
  developmentHeartbeat().configureServer({
    httpServer,
    ws: { send: (message) => messages.push(message) },
  });
  t.mock.timers.tick(29_999);
  assert.deepEqual(messages, []);
  t.mock.timers.tick(1);
  assert.deepEqual(messages, [{ type: 'ping' }]);
  t.mock.timers.tick(30_000);
  assert.deepEqual(messages, [{ type: 'ping' }, { type: 'ping' }]);
  httpServer.emit('close');
  t.mock.timers.tick(60_000);
  assert.equal(messages.length, 2);
});
