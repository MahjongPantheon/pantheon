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

/** Hold a screen lock only for visible table activity, including delayed broadcasts. */
export class ScreenAwake {
  private active = false;
  private disposed = false;
  private pending = false;
  private version = 0;
  private lock?: WakeLockSentinel;

  constructor() {
    document.addEventListener('visibilitychange', this.refresh);
  }

  setActive(active: boolean) {
    if (this.disposed || this.active === active) return;
    this.active = active;
    this.refresh();
  }

  private readonly refresh = () => {
    this.version++;
    void this.synchronize();
  };

  private async synchronize() {
    if (this.disposed || !this.active || document.hidden) {
      const lock = this.lock;
      this.lock = undefined;
      if (lock) await lock.release().catch(() => undefined);
      return;
    }
    const wakeLock = 'wakeLock' in navigator ? navigator.wakeLock : undefined;
    if (this.lock || this.pending || !wakeLock) return;
    const version = this.version;
    this.pending = true;
    try {
      const lock = await wakeLock.request('screen');
      if (
        this.disposed ||
        !this.active ||
        document.hidden ||
        version !== this.version ||
        lock.released
      ) {
        await lock.release().catch(() => undefined);
      } else {
        this.lock = lock;
        lock.addEventListener(
          'release',
          () => {
            if (this.lock === lock) this.lock = undefined;
          },
          { once: true }
        );
      }
    } catch {
      // Unsupported contexts, permission decisions and power-saving policies
      // must not interrupt play or retry on every incoming game packet.
    } finally {
      this.pending = false;
      if (version !== this.version) void this.synchronize();
    }
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.active = false;
    document.removeEventListener('visibilitychange', this.refresh);
    this.refresh();
  }
}
