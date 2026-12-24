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

import { vi } from 'vitest';
import { ConnectionMonitor } from './ConnectionMonitor';
import { ConnectionMock } from './ConnectionMock';

it('measures server-observed RTT, rejects unsolicited/duplicate replies, and stops probing on disconnect', async () => {
  vi.useFakeTimers();
  const socket = new ConnectionMock();
  const probes = vi.fn(async (_probe: ServerSideServerToClientPayloads['latencyProbe']) => {});
  const quality = vi.fn(
    async (_quality: ServerSideServerToClientPayloads['connectionQuality']) => {}
  );
  const measured = vi.fn();
  socket.onServerEvent('latencyProbe', probes);
  socket.onServerEvent('connectionQuality', quality);
  const monitor = new ConnectionMonitor(socket, measured);
  try {
    monitor.start();
    await socket.triggerClientEvent('latencyReply', [{ id: -1, clientReceivedAt: 1 }]);
    expect(measured).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(180);
    const probe = probes.mock.calls[0][0] as { id: number };
    const reply = { id: probe.id, clientReceivedAt: Date.now() + 60_000 };
    await socket.triggerClientEvent('latencyReply', [reply]);
    expect(measured).toHaveBeenCalledExactlyOnceWith(180);
    expect(quality).toHaveBeenCalledWith({
      rttMs: 180,
      serverNow: Date.now(),
      clientReceivedAt: reply.clientReceivedAt,
    });
    await socket.triggerClientEvent('latencyReply', [reply]);
    expect(measured).toHaveBeenCalledTimes(1);
    monitor.stop();
    await vi.advanceTimersByTimeAsync(15_000);
    expect(probes).toHaveBeenCalledTimes(1);
  } finally {
    monitor.stop();
    vi.useRealTimers();
  }
});
