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

import { replayIdPattern } from '../../../Common/replay/model';

/** Check immediately. A result can arrive just before the atomic file rename. */
export function watchReplayAvailability(link: string, onReady: () => void) {
  if (!URL.canParse(link, window.location.origin)) return;
  const url = new URL(link, window.location.origin);
  const id = url.pathname.match(/^\/replay\/([^/]+)$/)?.[1];
  if (!id || !replayIdPattern.test(id) || !['http:', 'https:'].includes(url.protocol)) return;
  // The public link can use a different hostname from the current Skadi tab.
  // Check the shared replay directory through this origin to avoid a cross-origin HEAD.
  const file = new URL(`/replays/${id}.json`, window.location.origin);
  let timer: ReturnType<typeof setTimeout>;
  let request: AbortController | undefined;
  let stopped = false;
  let retryMs = 500;

  const check = async () => {
    request = new AbortController();
    const timeout = setTimeout(() => request?.abort(), 10_000);
    let ready = false;
    try {
      const response = await fetch(file, {
        method: 'HEAD',
        credentials: 'omit',
        cache: 'no-store',
        signal: request.signal,
      });
      ready = response.ok;
    } catch {
      // A stalled or failed request must not leave the button disabled forever.
    } finally {
      clearTimeout(timeout);
      request = undefined;
    }
    if (stopped) return;
    if (ready) {
      onReady();
      return;
    }
    timer = setTimeout(check, retryMs);
    retryMs = Math.min(3000, retryMs * 2);
  };
  void check();
  return () => {
    stopped = true;
    clearTimeout(timer);
    request?.abort();
  };
}
