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

/** One bounded preparation worker. Playback and browser-owned APIs stay in the host. */
export class Preparation {
  private next = 0;
  private readonly pending = new Map<
    number,
    { resolve: (value: any) => void; reject: (error: Error) => void }
  >();
  private closed = false;
  private constructor(private readonly worker: Worker) {
    worker.addEventListener('message', ({ data }) => {
      const task = this.pending.get(data.id);
      if (!task) {
        data.value?.bitmap?.close();
        return;
      }
      this.pending.delete(data.id);
      if (data.error) task.reject(new Error(data.error));
      else task.resolve(data.value);
    });
    worker.addEventListener('error', (event) => {
      event.preventDefault();
      this.dispose('Skadi preparation worker failed');
    });
    worker.addEventListener('messageerror', () =>
      this.dispose('Invalid preparation worker response')
    );
  }
  static async create(): Promise<Preparation | undefined> {
    if (
      typeof Worker === 'undefined' ||
      typeof OffscreenCanvas === 'undefined' ||
      typeof createImageBitmap === 'undefined'
    )
      return;
    let preparation: Preparation | undefined;
    try {
      preparation = new Preparation(
        new Worker(new URL('./preparation.worker.ts', import.meta.url), {
          type: 'module',
          name: 'Skadi preparation',
        })
      );
      const ready = await preparation.request('ready', '');
      if (ready) return preparation;
    } catch {
      /* Unsupported workers retain the established main-thread preparation path. */
    }
    preparation?.dispose();
  }
  readonly request = (kind: string, key: string, options = ''): Promise<any> => {
    if (this.closed) {
      return kind === 'release'
        ? Promise.resolve()
        : Promise.reject(new Error('Skadi preparation worker is closed'));
    }
    const id = ++this.next;
    const request = new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      try {
        this.worker.postMessage({ id, kind, key, options });
      } catch (error) {
        this.pending.delete(id);
        reject(error instanceof Error ? error : new Error(String(error)));
      }
    });
    // Native cache disposal is fire-and-forget; termination already frees it.
    return kind === 'release' ? request.catch(() => undefined) : request;
  };
  dispose(message = 'Skadi preparation stopped') {
    if (this.closed) return;
    this.closed = true;
    this.worker.terminate();
    for (const task of this.pending.values()) task.reject(new Error(message));
    this.pending.clear();
  }
}
