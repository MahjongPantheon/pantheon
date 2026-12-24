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

export class Busy extends Error {}

export class BatchWriter<T> {
  private readonly pending: { value: T; resolve: () => void; reject: (error: unknown) => void }[] =
    [];
  private running?: Promise<void>;
  private timer?: ReturnType<typeof setTimeout>;
  private closed = false;

  constructor(
    private readonly write: (rows: T[]) => Promise<unknown>,
    private readonly size = 100,
    private readonly delay = 10,
    private readonly limit = 5000
  ) {}

  enqueue(value: T): Promise<void> {
    if (this.closed || this.pending.length >= this.limit) {
      return Promise.reject(new Busy('Analytics writer is busy'));
    }
    const result = new Promise<void>((resolve, reject) => {
      this.pending.push({ value, resolve, reject });
    });
    this.schedule();
    return result;
  }

  private schedule() {
    if (this.running || !this.pending.length) {
      return;
    }
    if (this.pending.length >= this.size || this.closed) {
      this.start();
    } else {
      this.timer ??= setTimeout(() => this.start(), this.delay);
    }
  }

  private start() {
    if (this.running || !this.pending.length) {
      return;
    }
    clearTimeout(this.timer);
    this.timer = undefined;
    const batch = this.pending.splice(0, this.size);
    this.running = Promise.resolve()
      .then(() => this.write(batch.map((item) => item.value)))
      .then(
        () => {
          for (const item of batch) item.resolve();
        },
        (error) => {
          for (const item of batch) item.reject(error);
        }
      )
      .finally(() => {
        this.running = undefined;
        this.schedule();
      });
  }

  async close() {
    this.closed = true;
    clearTimeout(this.timer);
    while (this.pending.length || this.running) {
      this.start();
      await this.running;
    }
  }
}
