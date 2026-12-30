/* This file is part of Pantheon. SPDX-License-Identifier: GPL-3.0-or-later */

/** Keep the development WebSocket alive when browser animation clocks are paused. */
export function developmentHeartbeat() {
  return {
    name: 'skadi-development-heartbeat',
    configureServer(server) {
      // Browser fake timers also pause Vite's client ping. Send traffic from the
      // server so Nginx's real idle deadline cannot force a page reload.
      const heartbeat = setInterval(() => server.ws.send({ type: 'ping' }), 30_000);
      heartbeat.unref();
      server.httpServer?.once('close', () => clearInterval(heartbeat));
    },
  };
}
