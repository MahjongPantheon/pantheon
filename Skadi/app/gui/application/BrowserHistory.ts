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

type Entry<T> = { state: T; key: string };

/** Same-document navigation: history entries contain only an opaque session marker. */
export class BrowserHistory<T> {
  private readonly session = Array.from(crypto.getRandomValues(new Uint32Array(4)), (value) =>
    value.toString(16)
  ).join('-');
  private readonly entries = new Map<number, Entry<T>>();
  private index = 1;
  private travelling = false;
  private locked = false;
  private readonly pop = (event: PopStateEvent) => {
    const target = event.state?.skadiNavigation;
    if (target?.session !== this.session || !this.entries.has(target.index)) return;
    if (this.travelling && target.index === this.index) {
      // Rebounding a blocked Back must not overwrite an action taken while the
      // browser was returning to this entry, such as confirming a lobby exit.
      this.travelling = false;
      this.sync();
      return;
    }
    if (
      this.options.locked() ||
      (target.index !== this.index &&
        this.options.canApply?.(this.entries.get(target.index)!.state) === false)
    ) {
      const distance = this.index - target.index;
      if (distance) {
        this.travelling = true;
        window.history.go(distance);
      } else this.travelling = false;
      return;
    }
    this.index = target.index;
    this.travelling = false;
    this.restore(this.entries.get(this.index)!.state);
  };

  constructor(
    private readonly options: {
      read(): T;
      key(state: T): string;
      apply(state: T): void;
      locked(): boolean;
      guard?(): boolean;
      canApply?(state: T): boolean;
      url?(state: T): string;
    }
  ) {
    const state = options.read();
    const entry = { state, key: options.key(state) };
    this.entries.set(0, entry);
    this.entries.set(1, entry);
    // A same-document base also protects a game restored immediately after loading.
    window.history.replaceState(this.marker(0), '', options.url?.(state));
    window.history.pushState(this.marker(1), '', options.url?.(state));
    window.addEventListener('popstate', this.pop);
  }

  private marker(index: number) {
    return { skadiNavigation: { session: this.session, index } };
  }

  private restore(state: T) {
    this.options.apply(state);
    // Expired challenges and access changes can redirect a saved destination.
    // Retain the resulting state and key for subsequent navigation.
    const restored = this.options.read();
    const entry = { state: restored, key: this.options.key(restored) };
    this.entries.set(this.index, entry);
    if (this.index === 1) this.entries.set(0, entry);
  }

  sync() {
    if (this.travelling) return;
    const locked = this.options.guard?.() ?? this.options.locked();
    const enteringGame = locked && !this.locked;
    this.locked = locked;
    if (locked && !enteringGame) return;
    const state = this.options.read();
    const key = this.options.key(state);
    const current = this.entries.get(this.index)!;
    if (current.key === key && !enteringGame) {
      current.state = state;
      if (this.index === 1) this.entries.set(0, { state, key });
      return;
    }
    if (!enteringGame && this.index > 1 && this.entries.get(this.index - 1)?.key === key) {
      // Reuse the entry with the destination chosen by the current action.
      this.entries.set(this.index - 1, { state, key });
      this.travelling = true;
      window.history.back();
      return;
    }
    for (const index of this.entries.keys()) if (index > this.index) this.entries.delete(index);
    this.entries.set(++this.index, { state, key });
    window.history.pushState(this.marker(this.index), '', this.options.url?.(state));
  }

  back(target?: { matches(state: T): boolean; fallback: T }) {
    if (this.travelling || this.options.locked()) return true;
    this.sync();
    if (this.travelling) return true;
    let destination = this.index - 1;
    if (target) {
      while (destination >= 1 && !target.matches(this.entries.get(destination)!.state))
        destination--;
      if (destination < 1) {
        if (this.options.canApply?.(target.fallback) === false) return true;
        const entry = { state: target.fallback, key: this.options.key(target.fallback) };
        this.entries.set(this.index, entry);
        if (this.index === 1) this.entries.set(0, entry);
        window.history.replaceState(
          this.marker(this.index),
          '',
          this.options.url?.(target.fallback)
        );
        this.restore(target.fallback);
        return true;
      }
    } else if (this.index <= 1) return false;
    this.travelling = true;
    if (target) window.history.go(destination - this.index);
    else window.history.back();
    return true;
  }

  dispose() {
    window.removeEventListener('popstate', this.pop);
  }
}
