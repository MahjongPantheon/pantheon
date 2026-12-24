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

import { Decoder, PacketType } from './socket-parser';
import type { Page } from '@playwright/test';

type SocketEvent = [string, unknown];

/** A decoder belongs to one Engine.IO session and direction, including transport upgrades. */
export function socketEventDecoder() {
  let events: SocketEvent[] = [];
  const decoder = new Decoder();
  decoder.on('decoded', (packet: { type: number; data?: unknown[] }) => {
    if (packet.type === PacketType.EVENT && typeof packet.data?.[0] === 'string')
      events.push([packet.data[0], packet.data[1]]);
  });
  return {
    read(payload: string | Buffer) {
      events = [];
      if (typeof payload !== 'string') decoder.add(payload);
      else
        for (const packet of payload.split('\x1e')) {
          // Engine.IO base64-encodes binary packets for HTTP long-polling.
          if (packet.startsWith('b')) decoder.add(Buffer.from(packet.slice(1), 'base64'));
        }
      return events;
    },
    destroy: () => decoder.destroy(),
  };
}

/** Decode a standalone stateless event, useful for wire-format unit assertions. */
export function skadiSocketEvents(payload: string | Buffer): SocketEvent[] {
  const decoder = socketEventDecoder();
  try {
    return decoder.read(payload);
  } finally {
    decoder.destroy();
  }
}

/** Observe complete sessions, so polling baselines remain valid after WebSocket upgrades. */
export function observeSkadiSocket(
  page: Page,
  callbacks: {
    received?: (events: SocketEvent[]) => void;
    sent?: (events: SocketEvent[]) => void;
  }
) {
  const sessions = new Map<
    string,
    { received: ReturnType<typeof socketEventDecoder>; sent: ReturnType<typeof socketEventDecoder> }
  >();
  let queue = Promise.resolve();
  let sequence = 0;
  const session = (id: string) => {
    let value = sessions.get(id);
    if (!value)
      sessions.set(id, (value = { received: socketEventDecoder(), sent: socketEventDecoder() }));
    return value;
  };
  const enqueue = (task: () => void | Promise<void>) => {
    queue = queue.then(task);
  };
  const polling = (url: string) =>
    url.includes('/socket.io/') && new URL(url).searchParams.get('transport') === 'polling';
  const opened = (payload: string | Buffer) => {
    if (typeof payload !== 'string' || !payload.startsWith('0')) return;
    return (JSON.parse(payload.split('\x1e')[0].slice(1)) as { sid: string }).sid;
  };
  page.on('request', (request) => {
    if (!polling(request.url()) || request.method() !== 'POST') return;
    const id = new URL(request.url()).searchParams.get('sid');
    const payload = request.postData();
    if (id && payload)
      enqueue(() => {
        callbacks.sent?.(session(id).sent.read(payload));
      });
  });
  page.on('response', (response) => {
    if (!polling(response.url()) || response.request().method() !== 'GET') return;
    // Queue the body read before later WebSocket frames can overtake this baseline.
    const body = response.text().catch(() => '');
    enqueue(async () => {
      const payload = await body;
      const id = new URL(response.url()).searchParams.get('sid') ?? opened(payload);
      if (id && payload) callbacks.received?.(session(id).received.read(payload));
    });
  });
  page.on('websocket', (socket) => {
    if (!socket.url().includes('/socket.io/')) return;
    let id = new URL(socket.url()).searchParams.get('sid') ?? `websocket-${++sequence}`;
    socket.on('framereceived', ({ payload }) =>
      enqueue(() => {
        const next = opened(payload);
        if (next) {
          if (!sessions.has(next)) sessions.set(next, session(id));
          id = next;
        }
        callbacks.received?.(session(id).received.read(payload));
      })
    );
    socket.on('framesent', ({ payload }) =>
      enqueue(() => {
        callbacks.sent?.(session(id).sent.read(payload));
      })
    );
  });
  page.on('close', () => {
    const cleanup = () => {
      for (const value of sessions.values()) {
        value.received.destroy();
        value.sent.destroy();
      }
      sessions.clear();
    };
    void queue.then(cleanup, cleanup);
  });
  return () => queue;
}
