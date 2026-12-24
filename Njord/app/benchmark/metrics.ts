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

/** Cumulative count/mean/max; percentiles use a bounded rolling sample. */
export class Samples {
  private readonly values: number[] = [];
  private count = 0;
  private total = 0;
  private max = 0;

  add(value: number) {
    this.values[this.count % 4096] = value;
    this.count++;
    this.total += value;
    this.max = Math.max(this.max, value);
  }

  summary() {
    const sorted = [...this.values].sort((a, b) => a - b);
    const percentile = (p: number) => sorted[Math.ceil(sorted.length * p) - 1] ?? null;
    return {
      count: this.count,
      meanMs: this.count ? this.total / this.count : null,
      maxMs: this.count ? this.max : null,
      p50Ms: percentile(0.5),
      p95Ms: percentile(0.95),
      p99Ms: percentile(0.99),
    };
  }
}

export class Metrics {
  readonly startedAt = Date.now();
  readonly active = new Map<string, number>();
  sessionsStarted = 0;
  sessionsCompleted = 0;
  roundsCompleted = 0;
  actionsSent = 0;
  snapshots = 0;
  errors = 0;
  readonly authMs = new Samples();
  readonly matchmakingMs = new Samples();
  readonly rttMs = new Samples();
  readonly decisionAdvanceMs = new Samples();
  readonly sessionMs = new Samples();

  startSession(id: string) {
    if (this.active.has(id)) return;
    this.active.set(id, Date.now());
    this.sessionsStarted++;
  }

  endSession(id: string, completed: boolean) {
    const start = this.active.get(id);
    if (start === undefined) return;
    this.active.delete(id);
    if (completed) {
      this.sessionsCompleted++;
      this.sessionMs.add(Date.now() - start);
    } else this.errors++;
  }
}
