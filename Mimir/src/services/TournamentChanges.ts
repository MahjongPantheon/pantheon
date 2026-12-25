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

import { UpdatePantheonTournaments, GetPantheonLobbyPlayers } from 'tsclients/proto/njord.pb.js';
import type { ConfigService } from './Config.js';

const pending = new WeakMap<ConfigService, { dirty: boolean }>();

/** Push committed changes to Njord, retrying an unavailable server or game consumers. */
export class TournamentChanges {
  constructor(private readonly config: ConfigService) {}

  async onlinePlayers(eventId: number) {
    return GetPantheonLobbyPlayers(
      { eventId },
      {
        baseURL: this.config.njordUrl,
        prefix: '/v2',
        headers: { 'X-Internal-Query-Secret': this.config.internalQuerySecret },
        rpcTransport: (url, options) =>
          fetch(url, {
            ...options,
            body: options.body instanceof Uint8Array ? new Uint8Array(options.body) : options.body,
            signal: AbortSignal.timeout(5000),
          }),
      }
    );
  }

  async notify() {
    if (!this.config.pantheonAddonEnabled) return;
    const result = await UpdatePantheonTournaments(
      {},
      {
        baseURL: this.config.njordUrl,
        prefix: '/v2',
        headers: { 'X-Internal-Query-Secret': this.config.internalQuerySecret },
        rpcTransport: (url, options) =>
          fetch(url, {
            ...options,
            body: options.body instanceof Uint8Array ? new Uint8Array(options.body) : options.body,
            signal: AbortSignal.timeout(5000),
          }),
      }
    );
    if (!result.success) throw new Error('Njord did not accept the tournament update');
  }

  notifyEventually() {
    if (!this.config.pantheonAddonEnabled) return;
    const existing = pending.get(this.config);
    if (existing) {
      existing.dirty = true;
      return;
    }
    const state = { dirty: true };
    pending.set(this.config, state);
    let retryDelay = 2000;
    const send = async () => {
      if (!this.config.pantheonAddonEnabled) {
        pending.delete(this.config);
        return;
      }
      try {
        do {
          state.dirty = false;
          await this.notify();
        } while (state.dirty);
        pending.delete(this.config);
      } catch {
        // Njord is optional. Its absence must not fail, delay, or log an error for Mimir RPCs.
        setTimeout(() => {
          void send();
        }, retryDelay).unref();
        retryDelay = Math.min(retryDelay * 2, 60_000);
      }
    };
    void send();
  }
}
