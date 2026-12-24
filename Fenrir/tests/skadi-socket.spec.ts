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

import { test } from './utils/addon-test';
import { expect } from '@playwright/test';
import {
  Encoder,
  PacketType,
  SnapshotSender,
  snapshotEvent,
  batchEvent,
} from './utils/socket-parser';
import { skadiSocketEvents, socketEventDecoder } from './utils/skadi-socket';

function frame(name: string, payload: unknown) {
  const [encoded] = new Encoder().encode({
    type: PacketType.EVENT,
    nsp: '/',
    data: [name, payload],
  });
  return Buffer.from(encoded);
}

test('SKADI-092: event observers decode binary WebSocket frames', () => {
  const payload = { lobby: 0, message: '東 — Привет 👋', from: 42 };
  expect(skadiSocketEvents(frame('lobbyChatMessage', payload))).toEqual([
    ['lobbyChatMessage', payload],
  ]);
  expect(skadiSocketEvents('2probe')).toEqual([]);
});

test('SKADI-093: event observers decode batched base64 polling frames', () => {
  const lobby = { lobby: 0, usersOnline: 4, usersWaiting: 0 };
  const body = [
    '0{"sid":"engine-session"}',
    'b' + frame('lobbyEntered', lobby).toString('base64'),
    '2',
    'b' + frame('matchmakingRequested', undefined).toString('base64'),
  ].join('\x1e');
  expect(skadiSocketEvents(body)).toEqual([
    ['lobbyEntered', lobby],
    ['matchmakingRequested', undefined],
  ]);
  const sender = new SnapshotSender();
  const observer = socketEventDecoder();
  const initial = { matchId: 'observer-game', hand: [0, 4], drawnTile: { player: 1, tile: 4 } };
  const first = frame(snapshotEvent, sender.encode(initial));
  expect(observer.read('b' + first.toString('base64'))).toEqual([['gameSnapshot', initial]]);
  const next = { matchId: 'observer-game', hand: [0] };
  expect(
    observer.read(
      frame(batchEvent, [
        ['handReady', { hand: [0] }],
        [snapshotEvent, sender.encode(next)],
      ])
    )
  ).toEqual([
    ['handReady', { hand: [0] }],
    ['gameSnapshot', next],
  ]);
  observer.destroy();
});
