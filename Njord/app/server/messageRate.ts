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

import type { Server, Socket } from 'socket.io';
import { createMetricsExporter } from '../../../Common/metricsExporter';

const sampleType = 'njord:message-rate';
type MessageSample = { type: typeof sampleType; incoming: number; outgoing: number };

/** Count application packets (one per outgoing batch); heartbeats and acks are excluded. */
export function startSocketMessageMeter(io: Server, report: (sample: MessageSample) => void) {
  let incoming = 0;
  let outgoing = 0;
  const countIncoming = () => {
    incoming++;
  };
  const countOutgoing = () => {
    outgoing++;
  };
  const attach = (socket: Socket) => {
    socket.onAny(countIncoming);
    socket.onAnyOutgoing(countOutgoing);
  };
  io.on('connection', attach);
  const timer = setInterval(() => {
    if (incoming || outgoing) report({ type: sampleType, incoming, outgoing });
    incoming = 0;
    outgoing = 0;
  }, 1000);
  timer.unref();

  return () => {
    clearInterval(timer);
    io.off('connection', attach);
    for (const socket of io.sockets.sockets.values()) {
      socket.offAny(countIncoming);
      socket.offAnyOutgoing(countOutgoing);
    }
  };
}

/** Publish cluster-wide one-minute means, including idle time, through Hugin. */
export function startMessageRateReporter(env: Record<string, string | undefined> = process.env) {
  const exporter = createMetricsExporter();
  const url =
    (env.HUGIN_URL_INTERNAL ?? env.HUGIN_URL ?? 'http://hugin.pantheon.internal').replace(
      /\/+$/,
      ''
    ) + '/addMetric';
  let incoming = 0;
  let outgoing = 0;
  let previous = performance.now();
  const timer = setInterval(() => {
    const now = performance.now();
    const seconds = (now - previous) / 1000;
    for (const [m, count] of [
      ['socket_messages_in_per_second_avg_1m', incoming],
      ['socket_messages_out_per_second_avg_1m', outgoing],
      ['socket_messages_per_second_avg_1m', incoming + outgoing],
    ] as const)
      exporter.record(url, { m, v: count / seconds, s: 'njord' });
    incoming = 0;
    outgoing = 0;
    previous = now;
  }, 60_000);
  timer.unref();

  return {
    record(message: unknown) {
      const sample = message as Partial<MessageSample> | null;
      if (
        !sample ||
        sample.type !== sampleType ||
        typeof sample.incoming !== 'number' ||
        !Number.isSafeInteger(sample.incoming) ||
        sample.incoming < 0 ||
        typeof sample.outgoing !== 'number' ||
        !Number.isSafeInteger(sample.outgoing) ||
        sample.outgoing < 0
      )
        return;
      incoming += sample.incoming;
      outgoing += sample.outgoing;
    },
    stop() {
      clearInterval(timer);
    },
  };
}
