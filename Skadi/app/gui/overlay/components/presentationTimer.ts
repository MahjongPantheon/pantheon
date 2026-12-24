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

import type { IClientState } from '../../../types';

export function activeClock(state: IClientState) {
  const player = state.auth?.playerId;
  if (!state.currentMatchId || player === undefined) return;
  return (
    state.timing?.clocks[player] ??
    Object.values(state.timing?.clocks ?? {})
      .filter((clock) => clock.kind === 'roundResults')
      .sort((a, b) => b.expiresAt - a.expiresAt)[0]
  );
}

export function clockOffset(state: IClientState, now: number) {
  return (
    state.connection?.serverOffsetMs ??
    (state.timing?.serverNow ?? now) - (state.timingReceivedAt ?? now)
  );
}

/** Each request gets one local start after presentation, preserved across duplicate snapshots. */
export class PresentationTimer {
  private key?: string;
  private startedAt?: number;
  private announced = false;
  private expired = false;

  update(state: IClientState, ready: boolean, now = Date.now()) {
    const clock = activeClock(state);
    if (!clock) return { visible: false };
    const offset = clockOffset(state, now);
    const key = `${state.currentMatchId}:${clock.requestId}`;
    if (key !== this.key) {
      this.key = key;
      this.startedAt = clock.presentedAt === undefined ? undefined : clock.presentedAt - offset;
      this.announced = clock.presentedAt !== undefined;
      this.expired = false;
    }
    const own = state.timing?.clocks[state.auth!.playerId]?.requestId === clock.requestId;
    let present: number | undefined;
    let expire: number | undefined;
    if (ready && this.startedAt === undefined) this.startedAt = now;
    if (ready && own && !this.announced && state.connection?.connected !== false) {
      this.announced = true;
      present = clock.requestId;
    }
    const deadline =
      this.startedAt === undefined
        ? undefined
        : Math.min(this.startedAt + clock.turnMs + clock.reserveMs, clock.expiresAt - offset);
    if (
      ready &&
      own &&
      !this.expired &&
      deadline !== undefined &&
      now >= deadline &&
      state.connection?.connected !== false
    ) {
      this.expired = true;
      expire = clock.requestId;
    }
    return {
      visible: ready && this.startedAt !== undefined,
      startedAt: this.startedAt === undefined ? undefined : this.startedAt + offset,
      present,
      expire,
    };
  }
}
