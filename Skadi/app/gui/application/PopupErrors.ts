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

type Message = string | (() => string);

/** One deadline per failure source, with one timer shared by every popup. */
export class PopupErrors {
  private readonly errors = new Map<string, { message: Message; until: number }>();
  private timer?: ReturnType<typeof setTimeout>;
  constructor(
    private readonly changed: () => void,
    private readonly priority: string[]
  ) {}

  set(key: string, message: Message | undefined) {
    if (message) this.errors.set(key, { message, until: Date.now() + 5000 });
    else this.errors.delete(key);
    this.schedule();
  }
  message(key: string): string {
    const error = this.errors.get(key);
    if (!error || error.until <= Date.now()) return '';
    return typeof error.message === 'function' ? error.message() : error.message;
  }
  current(exclude?: string) {
    for (const key of this.priority) {
      if (key === exclude) continue;
      const message = this.message(key);
      if (message) return { key, message };
    }
    return undefined;
  }
  private schedule() {
    clearTimeout(this.timer);
    this.timer = undefined;
    const now = Date.now();
    for (const [key, error] of this.errors) {
      if (error.until <= now) this.errors.delete(key);
    }
    const next = Math.min(...[...this.errors.values()].map((error) => error.until));
    if (Number.isFinite(next))
      this.timer = setTimeout(() => {
        this.schedule();
        this.changed();
      }, next - now);
  }
  dispose() {
    clearTimeout(this.timer);
    this.errors.clear();
  }
}
