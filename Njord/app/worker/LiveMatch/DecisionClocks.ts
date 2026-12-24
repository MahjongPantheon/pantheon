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

export const defaultTiming = { turnMs: 5000, reserveMs: 20_000, roundResultsMs: 5000 };
export type TimingOptions = typeof defaultTiming;

/** Mirrors Skadi's 300 ms yaku fades with 200 ms gaps before confirmation starts. */
export function resultAnimationsMs(status: Ron | Tsumo | Draw | AbortiveDraw) {
  const wins = status.type === 'ron' ? status.wins : status.type === 'tsumo' ? [status] : [];
  return wins.reduce((sum, win) => sum + Math.max(0, Object.keys(win.yaku).length * 500 - 200), 0);
}

/** Presentation starts normal thinking time; a fixed watchdog also covers absent clients. */
export class DecisionClocks {
  private readonly reserves = new Map<number, number>();
  private readonly active = new Map<number, DecisionClock & { graceMs: number }>();
  readonly options: TimingOptions;

  constructor(options: Partial<TimingOptions> = {}) {
    this.options = { ...defaultTiming, ...options };
  }

  reset(players: number[]) {
    this.active.clear();
    for (const player of players) this.reserves.set(player, this.options.reserveMs);
  }

  /** Private challenge sessions freeze their clocks while the human reconnects. */
  shift(milliseconds: number) {
    for (const clock of this.active.values()) {
      clock.startedAt += milliseconds;
      clock.expiresAt += milliseconds;
      if (clock.presentedAt !== undefined) clock.presentedAt += milliseconds;
    }
  }

  start(
    player: number,
    requestId: number,
    results: boolean,
    rttMs = 0,
    resultPages = 1,
    animationMs = 0
  ) {
    const startedAt = Date.now();
    // Each winner and the payments page get a confirmation window. Payments first
    // hold initial scores for 500 ms, then count to the settled scores over 800 ms.
    const turnMs = results
      ? this.options.roundResultsMs * resultPages + 1300 + animationMs
      : this.options.turnMs;
    const reserveMs = results ? 0 : (this.reserves.get(player) ?? this.options.reserveMs);
    this.active.set(player, {
      requestId,
      kind: results ? 'roundResults' : 'decision',
      startedAt,
      turnMs,
      reserveMs,
      expiresAt: startedAt + 2 * (turnMs + reserveMs),
      // Fixed for this request: reconnecting or delaying later probes cannot extend it.
      graceMs: results ? 0 : Math.min(1500, 250 + Math.ceil(Math.max(0, rttMs) * 1.5)),
    });
  }

  present(player: number, requestId: number, receivedAt: number) {
    const clock = this.active.get(player);
    if (!clock || clock.requestId !== requestId || clock.presentedAt !== undefined) return false;
    if (receivedAt > clock.expiresAt) return false;
    clock.presentedAt = Math.max(clock.startedAt, receivedAt);
    return true;
  }

  deadline(player: number) {
    const clock = this.active.get(player);
    if (!clock) return;
    if (clock.kind === 'roundResults' && clock.presentedAt !== undefined)
      return Math.min(clock.expiresAt, clock.presentedAt + clock.turnMs);
    return clock.expiresAt + clock.graceMs;
  }

  finish(player: number, receivedAt = Date.now()) {
    const clock = this.active.get(player);
    if (!clock) return;
    if (clock.kind === 'decision')
      this.reserves.set(
        player,
        Math.max(
          0,
          clock.reserveMs -
            Math.max(0, receivedAt - (clock.presentedAt ?? clock.startedAt) - clock.turnMs)
        )
      );
    this.active.delete(player);
  }

  snapshot(): GameTimingState {
    return {
      serverNow: Date.now(),
      turnMs: this.options.turnMs,
      reserveMs: Object.fromEntries(this.reserves),
      clocks: Object.fromEntries(
        [...this.active].map(([player, { graceMs: _grace, ...clock }]) => [player, clock])
      ),
    };
  }
}
