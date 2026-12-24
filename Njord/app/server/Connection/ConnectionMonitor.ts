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

import type { Connection } from './Connection';

/** Measure an authenticated socket's round trip using a server-issued probe. */
export class ConnectionMonitor {
  private interval?: ReturnType<typeof setInterval>;
  private pending?: { id: number; sentAt: number };
  private sequence = 0;
  private smoothed?: number;

  constructor(
    private readonly socket: Connection,
    private readonly measured: (rttMs: number) => void
  ) {
    socket.on('latencyReply', (reply) => {
      const probe = this.pending;
      if (!probe || reply.id !== probe.id || !Number.isFinite(reply.clientReceivedAt)) return;
      this.pending = undefined;
      const rtt = Math.max(0, Date.now() - probe.sentAt);
      if (rtt > 10_000) return;
      this.smoothed = this.smoothed === undefined ? rtt : this.smoothed * 0.75 + rtt * 0.25;
      const rttMs = Math.round(this.smoothed);
      this.measured(rttMs);
      void this.socket
        .emit('connectionQuality', {
          rttMs,
          serverNow: Date.now(),
          clientReceivedAt: reply.clientReceivedAt,
        })
        .catch(console.error);
    });
  }

  start() {
    this.stop();
    this.probe();
    this.interval = setInterval(() => this.probe(), 5000);
    this.interval.unref?.();
  }

  private probe() {
    if (this.pending && Date.now() - this.pending.sentAt < 10_000) return;
    this.pending = { id: ++this.sequence, sentAt: Date.now() };
    void this.socket.emit('latencyProbe', this.pending).catch(console.error);
  }

  stop() {
    clearInterval(this.interval);
    this.pending = undefined;
    this.smoothed = undefined;
  }
}
