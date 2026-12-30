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

import {
  applySpectatorEntry,
  type SpectatorEntry,
  type SpectatorTable,
} from '../../../Common/spectator';

const resultKey = (table: SpectatorTable) =>
  table.roundResult && JSON.stringify([table.roundResult.status, table.roundResult.settlement]);

type WatchPresentation = SpectatorTable & { waitingForNextRound: boolean };

/** Receiving continues while the watcher reads results. Only presentation pauses. */
export class WatchQueue {
  private table?: SpectatorTable;
  private pending: SpectatorEntry[] = [];
  private held?: string;
  private acknowledged?: string;
  private terminal?: () => void;
  sequence = 0;

  constructor(private readonly present: (table: WatchPresentation, restored: boolean) => void) {}

  get paused() {
    return this.held !== undefined;
  }

  restore(entry: SpectatorEntry) {
    // A reconnect must not dismiss the page currently being read. Keep already
    // received entries and append a newer full checkpoint if messages were missed.
    if (this.paused) {
      if (entry.sequence > this.sequence) {
        this.sequence = entry.sequence;
        this.pending.push(entry);
      }
      return;
    }
    this.reset();
    this.sequence = entry.sequence;
    this.apply(entry, true);
  }

  /** Skip a throttled presentation backlog, retaining the newest released data. */
  resynchronize(entry?: SpectatorEntry) {
    if (!entry && this.table) {
      let state = this.table;
      for (const pending of this.pending) state = applySpectatorEntry(state, pending);
      entry = { sequence: this.sequence, at: 0, state };
    }
    if (!entry) return;
    this.reset();
    this.restore(entry);
  }

  receive(entries: SpectatorEntry[]) {
    for (const entry of entries) {
      if (entry.sequence <= this.sequence) continue;
      if (entry.sequence !== this.sequence + 1) return false;
      this.sequence = entry.sequence;
      this.pending.push(entry);
    }
    this.drain();
    return true;
  }

  closeResults = () => {
    if (!this.paused) return;
    this.acknowledged = this.held;
    this.held = undefined;
    if (this.table) this.present(this.visibleTable(), false);
    this.drain();
  };

  finish(terminal: () => void) {
    if (this.paused) this.terminal = terminal;
    else if (!this.table?.result) terminal();
  }

  reset() {
    this.table = undefined;
    this.pending = [];
    this.held = undefined;
    this.acknowledged = undefined;
    this.terminal = undefined;
    this.sequence = 0;
  }

  private visibleTable(): WatchPresentation {
    const table = this.table!;
    const closed = resultKey(table) === this.acknowledged && this.acknowledged !== undefined;
    return {
      ...table,
      waitingForNextRound: closed && !table.result,
      roundResult: closed ? undefined : table.roundResult,
      // The renderer has already cleared the ending table behind results. Do not
      // rebuild that hand while handing off to the next released round.
      frame: closed
        ? {
            ...table.frame,
            hands: [[], [], [], []],
            melds: [[], [], [], []],
            discards: [[], [], [], []],
            obtained: [[], [], [], []],
            drawn: undefined,
            acting: undefined,
            lastDiscard: undefined,
          }
        : table.frame,
      result: this.paused ? undefined : table.result,
    };
  }

  private apply(entry: SpectatorEntry, restored = false) {
    this.table = applySpectatorEntry(this.table, entry);
    const key = resultKey(this.table);
    if (key && key !== this.acknowledged) this.held = key;
    this.present(this.visibleTable(), restored);
  }

  private drain() {
    while (!this.paused && this.pending.length) this.apply(this.pending.shift()!);
    if (!this.paused && this.terminal) {
      const terminal = this.terminal;
      this.terminal = undefined;
      // A received final result remains viewable even after the server stops
      // accepting new spectators for this completed broadcast.
      if (!this.table?.result) terminal();
    }
  }
}
