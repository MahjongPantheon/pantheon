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

/** Persist only completed startup resources, including the first load before a PWA controls the page. */
export async function cacheStartupResources(sources: string[]) {
  if (!globalThis.isSecureContext || !('caches' in globalThis)) return;
  try {
    const cache = await caches.open('skadi-resources');
    await Promise.allSettled(
      sources.map(async (source) => {
        if (await cache.match(source)) return;
        const response = await fetch(source, { cache: 'force-cache' });
        if (response.ok) await cache.put(source, response);
      })
    );
  } catch {
    /* Offline or storage restrictions must not prevent the interface from opening. */
  }
}
