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

export const tileArtworks = ['original', 'aligned', 'warlock'] as const;
export type TileArtwork = (typeof tileArtworks)[number];
const key = 'skadi.tileArtwork';
const listeners = new Set<() => void>();
let fallback: TileArtwork = 'original';
export const isTileArtwork = (value: unknown): value is TileArtwork =>
  tileArtworks.some((artwork) => artwork === value);
export function tileArtwork(): TileArtwork {
  try {
    const stored = localStorage.getItem(key);
    if (isTileArtwork(stored)) fallback = stored;
  } catch {
    // Keep the session preference when persistent storage is unavailable.
  }
  return fallback;
}
export function setTileArtwork(value: TileArtwork) {
  if (!isTileArtwork(value)) return;
  fallback = value;
  try {
    localStorage.setItem(key, value);
  } catch {
    /* Optional persistence. */
  }
  for (const listener of listeners) listener();
}
export function onTileArtwork(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
