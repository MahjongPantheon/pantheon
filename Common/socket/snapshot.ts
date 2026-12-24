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

export const snapshotEvent = '~snapshot';
type State = Record<string, unknown>;
/** Base sequence (0 = full state), new sequence, changed fields, deleted fields. */
export type SnapshotFrame = [number, number, State, Record<string, true>];

const record = (value: unknown): value is State =>
  value !== null &&
  typeof value === 'object' &&
  (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);
function equal(left: unknown, right: unknown): boolean {
  if (Object.is(left, right)) return true;
  if (Array.isArray(left) && Array.isArray(right)) {
    if (left.length !== right.length) return false;
    for (let index = 0; index < left.length; index++)
      if (!equal(left[index], right[index])) return false;
    return true;
  }
  if (!record(left) || !record(right)) return false;
  const keys = Object.keys(left);
  return (
    keys.length === Object.keys(right).length &&
    keys.every((key) => Object.hasOwn(right, key) && equal(left[key], right[key]))
  );
}

/** Owned by one authenticated socket, never by Socket.IO's shared encoder. */
export class SnapshotSender {
  private previous?: State;
  private sequence = 0;

  encode(state: State): SnapshotFrame {
    // Queued frames must not observe later mutations of their caller's object.
    state = structuredClone(state);
    const previous = this.previous;
    const full = !previous || previous.matchId !== state.matchId || state.syncId !== undefined;
    const changed: State = {};
    const removed: Record<string, true> = {};
    if (!full) {
      for (const [key, value] of Object.entries(state))
        if (!Object.hasOwn(previous, key) || !equal(previous[key], value))
          Object.defineProperty(changed, key, { value, enumerable: true });
      for (const key of Object.keys(previous))
        if (!Object.hasOwn(state, key))
          Object.defineProperty(removed, key, { value: true, enumerable: true });
    }
    const base = full ? 0 : this.sequence;
    this.previous = state;
    return [base, ++this.sequence, full ? state : changed, removed];
  }

  clear() {
    this.previous = undefined;
    this.sequence = 0;
  }
}

/** Owned by one decoder/namespace; reconnect and explicit sync always rebase. */
export class SnapshotReceiver {
  private state?: State;
  private sequence = 0;

  apply(frame: unknown): State {
    if (!Array.isArray(frame) || frame.length !== 4) throw new Error('Invalid snapshot frame');
    const [base, sequence, changed, removed] = frame as SnapshotFrame;
    if (
      !Number.isSafeInteger(base) ||
      base < 0 ||
      !Number.isSafeInteger(sequence) ||
      sequence <= base ||
      !record(changed) ||
      !record(removed) ||
      Object.values(removed).some((value) => value !== true)
    )
      throw new Error('Invalid snapshot frame');
    if (base !== 0 && (!this.state || base !== this.sequence || sequence !== base + 1))
      throw new Error('Snapshot baseline missing');
    const state = { ...(base === 0 ? {} : this.state), ...changed };
    for (const key of Object.keys(removed)) delete state[key];
    if (typeof state.matchId !== 'string' || (base !== 0 && state.matchId !== this.state!.matchId))
      throw new Error('Invalid snapshot match');
    // Application listeners may retain or mutate their copy; the wire baseline is private.
    this.state = structuredClone(state);
    this.sequence = sequence;
    return state;
  }
}
