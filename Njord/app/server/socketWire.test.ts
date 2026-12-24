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

import * as messagePack from 'socket.io-msgpack-parser';
import * as parser from '../util/socketParser';
import { batchEvent, maxBatchEvents, responseReference } from '../../../Common/socket/wire';
import { snapshotEvent, SnapshotReceiver, SnapshotSender } from '../../../Common/socket/snapshot';
import { socketSnapshot } from '../tests/socketFixture';

const packet = (event: string, value: unknown, nsp = '/') => ({
  type: 2,
  nsp,
  data: [event, value],
});
const encode = (event: string, value: unknown, nsp = '/') =>
  new parser.Encoder().encode(packet(event, value, nsp))[0];
const collect = (decoder = new parser.Decoder()) => {
  const decoded: any[] = [];
  decoder.on('decoded', (value) => decoded.push(value));
  return { decoder, decoded };
};

it('round-trips aliases, literal short keys, Unicode, binary, null and undefined without mutation', () => {
  const source = {
    requestId: 0,
    action: { player: 1, status: { canRon: false } },
    a: 'literal a',
    q: 'literal q',
    '~a': 'escaped key',
    nested: { at: 0, authToken: 'test-only', id: 0 },
    optional: undefined,
    deletion: null,
    empty: [],
    binary: Buffer.from([0, 1, 255]),
    message: '東 — Привет 👋',
    literal: JSON.parse('{"__proto__":{"polluted":true},"constructor":"literal"}'),
  };
  const before = structuredClone(source);
  const { decoder, decoded } = collect();
  decoder.add(encode('roundTrip', source));
  expect(decoded[0].data).toStrictEqual(['roundTrip', source]);
  expect(source).toEqual({ ...before, binary: source.binary });
  expect(Object.hasOwn(decoded[0].data[1].literal, '__proto__')).toBe(true);
  expect(({} as Record<string, unknown>).polluted).toBeUndefined();
});

it('keeps acknowledgement IDs and control packets intact', () => {
  const packets = [
    { type: 0, nsp: '/watch', data: { sid: 'test' } },
    { type: 1, nsp: '/watch' },
    { type: 3, nsp: '/', id: 0, data: [{ optional: undefined, removed: null }] },
    { ...packet('unknown-event', { requestId: 0 }, '/watch'), id: 0 },
  ];
  const { decoder, decoded } = collect();
  for (const value of packets) decoder.add(new parser.Encoder().encode(value)[0]);
  expect(decoded).toStrictEqual(packets);
});

it('applies snapshot changes and deletions while preserving every full domain snapshot', () => {
  const sender = new SnapshotSender();
  const receiver = new SnapshotReceiver();
  const first = socketSnapshot();
  const initial = sender.encode(first);
  expect(receiver.apply(initial)).toStrictEqual(first);
  const next = structuredClone(first);
  next.discards[1].push(120);
  next.hand.pop();
  next.isFuriten = true;
  delete next.drawnTile;
  const delta = sender.encode(next);
  expect(delta[0]).toBe(1);
  expect(delta[2]).not.toHaveProperty('players');
  expect(delta[3]).toHaveProperty('drawnTile', true);
  expect(receiver.apply(delta)).toStrictEqual(next);
  next.isFuriten = false;
  next.riichiCount = 0;
  expect(receiver.apply(sender.encode(next))).toStrictEqual(next);
  const recovery = { ...next, syncId: 'foreground-1' };
  expect(sender.encode(recovery)[0]).toBe(0);
  sender.clear();
  expect(sender.encode({ ...next, matchId: 'another-game' })[0]).toBe(0);
});

it('captures queued snapshots before the caller mutates its hand or rivers', () => {
  const sender = new SnapshotSender();
  const state = socketSnapshot();
  const first = sender.encode(state);
  state.hand.pop();
  state.discards[1].push(120);
  const second = sender.encode(state);
  const receiver = new SnapshotReceiver();
  expect(receiver.apply(first).hand).toHaveLength(14);
  expect(receiver.apply(second)).toStrictEqual(state);
});

it('keeps its receive baseline independent of application-side mutations', () => {
  const sender = new SnapshotSender();
  const receiver = new SnapshotReceiver();
  const state = socketSnapshot();
  const shown = receiver.apply(sender.encode(state));
  (shown.hand as number[]).pop();
  const next = { ...state, currentMoveIdx: 1 };
  expect(receiver.apply(sender.encode(next))).toStrictEqual(next);
});

it('transmits array entries removed by leaving sparse slots', () => {
  const sender = new SnapshotSender();
  const { decoder, decoded } = collect();
  const first = { ...socketSnapshot(), slots: [1, 2] };
  decoder.add(encode(snapshotEvent, sender.encode(first)));
  decoder.add(encode(snapshotEvent, sender.encode({ ...first, slots: Array(2) })));
  expect(decoded[1].data[1].slots).toStrictEqual([undefined, undefined]);
});

it('restores batched events in order and isolates namespace and socket baselines', () => {
  const first = new SnapshotSender();
  const second = new SnapshotSender();
  const { decoder, decoded } = collect();
  const own = socketSnapshot();
  const other = { ...socketSnapshot(), hand: [3, 7, 11] };
  decoder.add(
    encode(batchEvent, [
      ['handReady', { hand: own.hand }],
      [snapshotEvent, first.encode(own)],
    ])
  );
  decoder.add(encode(snapshotEvent, second.encode(other), '/other'));
  const changed = { ...own, currentMoveIdx: 1 };
  decoder.add(encode(snapshotEvent, first.encode(changed)));
  expect(decoded.map((item) => [item.nsp, item.data[0]])).toEqual([
    ['/', 'handReady'],
    ['/', 'gameSnapshot'],
    ['/other', 'gameSnapshot'],
    ['/', 'gameSnapshot'],
  ]);
  expect(decoded[2].data[1].hand).toEqual(other.hand);
  expect(decoded[3].data[1]).toStrictEqual(changed);
  const independent = collect();
  expect(() => independent.decoder.add(encode(snapshotEvent, first.encode(changed)))).toThrow(
    'baseline'
  );
  decoder.destroy();
  expect(() => decoder.add(encode(snapshotEvent, first.encode(changed)))).toThrow('baseline');
  first.clear();
  decoder.add(encode(snapshotEvent, first.encode(changed)));
});

it('rejects malformed, oversized, acknowledged and client-originated server batches', () => {
  for (const batch of [[], [['pass', {}]], Array(maxBatchEvents + 1).fill(['handReady', {}])])
    expect(() => collect().decoder.add(encode(batchEvent, batch))).toThrow('batch');
  const withAck = { ...packet(batchEvent, [['handReady', { hand: [] }]]), id: 1 };
  expect(() => collect().decoder.add(new parser.Encoder().encode(withAck)[0])).toThrow('batch');
  const server = new parser.serverParser.Decoder();
  expect(() => server.add(encode(batchEvent, [['handReady', { hand: [] }]]))).toThrow(
    'server-only'
  );
  expect(() =>
    server.add(encode(snapshotEvent, new SnapshotSender().encode(socketSnapshot())))
  ).toThrow('server-only');
});

it('uses only the authoritative request ID in a compact reaction reference', () => {
  const action = {
    requestId: 42,
    type: 'egress_tileTaken',
    status: { takenTile: 12, canRon: false },
  };
  expect(responseReference(action)).toEqual({ requestId: 42 });
  expect(action.status.takenTile).toBe(12);
});

it('reduces frames and bytes for the same ordered 24-discard trace', () => {
  const sender = new SnapshotSender();
  const { decoder, decoded } = collect();
  const legacy = new messagePack.Encoder();
  let state = socketSnapshot();
  let before = 0;
  let after = 0;
  const expected: unknown[][] = [];
  for (let move = 0; move < 24; move++) {
    state = structuredClone(state);
    const player = state.players[move % 4];
    state.currentMoveIdx = move;
    state.discards[player].push(move);
    state.timing!.serverNow++;
    const action = [
      'tileTakenByOther',
      { playerId: player, takenTile: -1, tilesRemaining: 69 - move },
    ];
    const snapshot = ['gameSnapshot', state];
    for (const event of [action, snapshot]) {
      before += (legacy.encode({ type: 2, nsp: '/', data: event }) as unknown as Uint8Array[])[0]
        .byteLength;
      expected.push(event);
    }
    const frame = encode(batchEvent, [action, [snapshotEvent, sender.encode(state)]]);
    after += frame.byteLength;
    decoder.add(frame);
  }
  expect(decoded.map((item) => item.data)).toStrictEqual(expected);
  expect(after).toBeLessThan(before * 0.5);
  console.info(`Same 24-discard trace: 48 → 24 frames; ${before} → ${after} MessagePack bytes`);
});
