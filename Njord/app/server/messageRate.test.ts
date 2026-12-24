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

import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { Server } from 'socket.io';
import * as parser from '../util/socketParser';
import { io as connect } from 'socket.io-client';
import { afterEach, beforeEach, describe, vi } from 'vitest';
import { startMessageRateReporter, startSocketMessageMeter } from './messageRate';

describe('one-minute message-rate export', () => {
  const fetchMock = vi.fn<typeof fetch>();
  beforeEach(() => {
    vi.useFakeTimers();
    fetchMock.mockReset().mockImplementation(async () => new Response('ok'));
    vi.stubGlobal('fetch', fetchMock);
  });
  afterEach(() => {
    vi.clearAllTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  function values(call = 0) {
    const batch = JSON.parse(fetchMock.mock.calls[call][1]?.body as string);
    expect(batch.map((metric: { s: string }) => metric.s)).toEqual(['njord', 'njord', 'njord']);
    return Object.fromEntries(
      batch.map((metric: { m: string; v: number }) => [metric.m, metric.v])
    );
  }

  it('averages all worker counts over a full minute, includes idle time, resets and stops', async () => {
    const log = vi.spyOn(console, 'log');
    const reporter = startMessageRateReporter({ HUGIN_URL_INTERNAL: 'http://hugin.test' });
    reporter.record({ type: 'njord:message-rate', incoming: 600, outgoing: 1200 });
    await vi.advanceTimersByTimeAsync(30_000);
    reporter.record({ type: 'njord:message-rate', incoming: 300, outgoing: 600 });
    await vi.advanceTimersByTimeAsync(29_999);
    expect(fetchMock).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(101);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe('http://hugin.test/addMetric');
    expect(fetchMock.mock.calls[0][1]?.method).toBe('post');
    expect(values()).toEqual({
      socket_messages_in_per_second_avg_1m: 15,
      socket_messages_out_per_second_avg_1m: 30,
      socket_messages_per_second_avg_1m: 45,
    });
    await vi.advanceTimersByTimeAsync(60_000);
    expect(values(1)).toEqual({
      socket_messages_in_per_second_avg_1m: 0,
      socket_messages_out_per_second_avg_1m: 0,
      socket_messages_per_second_avg_1m: 0,
    });
    expect(log).not.toHaveBeenCalled();
    reporter.stop();
    await vi.advanceTimersByTimeAsync(120_000);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('normalizes by elapsed time when a reporting interval is delayed', async () => {
    const now = vi.spyOn(performance, 'now').mockReturnValue(0);
    const reporter = startMessageRateReporter({});
    reporter.record({ type: 'njord:message-rate', incoming: 120, outgoing: 240 });
    now.mockReturnValue(120_000);
    await vi.advanceTimersByTimeAsync(60_100);
    expect(values()).toEqual({
      socket_messages_in_per_second_avg_1m: 1,
      socket_messages_out_per_second_avg_1m: 2,
      socket_messages_per_second_avg_1m: 3,
    });
    reporter.stop();
  });

  it('ignores unrelated cluster traffic and malformed samples', async () => {
    const reporter = startMessageRateReporter({});
    for (const message of [
      null,
      undefined,
      'shutdown',
      { type: 'adapter', incoming: 10, outgoing: 10 },
      { type: 'njord:message-rate', incoming: -1, outgoing: 1 },
      { type: 'njord:message-rate', incoming: 1, outgoing: Infinity },
      { type: 'njord:message-rate', incoming: '1', outgoing: 1 },
    ])
      reporter.record(message);
    await vi.advanceTimersByTimeAsync(60_100);
    expect(Object.values(values())).toEqual([0, 0, 0]);
    reporter.stop();
  });

  it.each([
    [
      { HUGIN_URL_INTERNAL: 'http://internal.test/', HUGIN_URL: 'http://public.test' },
      'http://internal.test/addMetric',
    ],
    [{ HUGIN_URL: 'http://public.test/' }, 'http://public.test/addMetric'],
    [{}, 'http://hugin.pantheon.internal/addMetric'],
  ])('uses the configured Hugin endpoint: %s', async (env, url) => {
    const reporter = startMessageRateReporter(env);
    await vi.advanceTimersByTimeAsync(60_100);
    expect(fetchMock.mock.calls[0][0]).toBe(url);
    reporter.stop();
  });

  it("discards a failed export and publishes only the next minute's fresh average", async () => {
    fetchMock.mockRejectedValueOnce(new Error('Hugin unavailable'));
    const reporter = startMessageRateReporter({});
    reporter.record({ type: 'njord:message-rate', incoming: 600, outgoing: 1200 });
    await vi.advanceTimersByTimeAsync(60_100);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    reporter.record({ type: 'njord:message-rate', incoming: 120, outgoing: 240 });
    await vi.advanceTimersByTimeAsync(60_000);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(values(1)).toEqual({
      socket_messages_in_per_second_avg_1m: 2,
      socket_messages_out_per_second_avg_1m: 4,
      socket_messages_per_second_avg_1m: 6,
    });
    reporter.stop();
  });

  it('keeps counting while Hugin stalls and coalesces pending minutes into the latest gauges', async () => {
    let finish!: (response: Response) => void;
    fetchMock.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        })
    );
    const reporter = startMessageRateReporter({});
    reporter.record({ type: 'njord:message-rate', incoming: 600, outgoing: 1200 });
    await vi.advanceTimersByTimeAsync(60_100);
    const signal = fetchMock.mock.calls[0][1]?.signal;
    reporter.record({ type: 'njord:message-rate', incoming: 120, outgoing: 240 });
    await vi.advanceTimersByTimeAsync(60_000);
    reporter.record({ type: 'njord:message-rate', incoming: 180, outgoing: 360 });
    await vi.advanceTimersByTimeAsync(60_000);
    expect(signal?.aborted).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    // Even a transport that ignores abort keeps just one request and the latest three gauges.
    finish(new Response('ok'));
    await vi.advanceTimersByTimeAsync(100);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(values(1)).toEqual({
      socket_messages_in_per_second_avg_1m: 3,
      socket_messages_out_per_second_avg_1m: 6,
      socket_messages_per_second_avg_1m: 9,
    });
    reporter.stop();
  });
});

it('meters real Socket.IO events and broadcast recipients without counting acknowledgements', async () => {
  const http = createServer();
  const io = new Server(http, { parser: parser.serverParser });
  const reports: Array<{ incoming: number; outgoing: number }> = [];
  let sampled: () => void;
  const sample = new Promise<void>((resolve) => {
    sampled = resolve;
  });
  const stop = startSocketMessageMeter(io, (counts) => {
    reports.push(counts);
    if (reports.reduce((sum, report) => sum + report.outgoing, 0) === 4) sampled();
  });
  io.on('connection', (socket) => {
    socket.on('work', (ack) => {
      socket.emit('reply');
      ack();
    });
  });
  await new Promise<void>((resolve) => {
    http.listen(0, '127.0.0.1', resolve);
  });
  const url = `http://127.0.0.1:${(http.address() as AddressInfo).port}`;
  const clients = [
    connect(url, { parser, transports: ['websocket'], forceNew: true, autoConnect: false }),
    connect(url, { parser, transports: ['websocket'], forceNew: true, autoConnect: false }),
  ];
  try {
    await Promise.all(
      clients.map(
        (client) =>
          new Promise<void>((resolve, reject) => {
            client.once('connect', resolve);
            client.once('connect_error', reject);
            client.connect();
          })
      )
    );
    await Promise.all(clients.map((client) => client.timeout(2000).emitWithAck('work')));
    io.emit('notice');
    await sample;
    expect(reports.reduce((sum, report) => sum + report.incoming, 0)).toBe(2);
    expect(reports.reduce((sum, report) => sum + report.outgoing, 0)).toBe(4);
    stop();
    for (const socket of io.sockets.sockets.values()) {
      expect(socket.listenersAny()).toHaveLength(0);
      expect(socket.listenersAnyOutgoing()).toHaveLength(0);
    }
  } finally {
    stop();
    clients.forEach((client) => client.disconnect());
    await io.close();
  }
});
