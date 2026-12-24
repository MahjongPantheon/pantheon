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

import { sanitizeCosmetics, tileBackIds, type PlayerCosmetics } from '../../../../Common/cosmetics';

export { tileBackIds };
export type TileBack = (typeof tileBackIds)[number];
export const defaultTileBack: TileBack = 'cedar';
export type Cosmetics = PlayerCosmetics & { tileBack: TileBack };
const key = 'skadi.cosmetics';
const listeners = new Set<() => void>();
let memory: Cosmetics | undefined;
let memoryOnly = false;

export function cosmetics(): Cosmetics {
  if (memoryOnly && memory) return memory;
  try {
    const data = JSON.parse(localStorage.getItem(key) ?? '{}');
    return {
      ...sanitizeCosmetics(data),
      tileBack: tileBackIds.includes(data?.tileBack) ? data.tileBack : defaultTileBack,
    };
  } catch {
    return memory ?? { ...sanitizeCosmetics(undefined), tileBack: defaultTileBack };
  }
}
export function setCosmetics(change: Partial<Cosmetics>) {
  const next = { ...cosmetics(), ...change };
  memory = {
    ...sanitizeCosmetics(next),
    tileBack: tileBackIds.includes(next.tileBack) ? next.tileBack : defaultTileBack,
  };
  try {
    localStorage.setItem(key, JSON.stringify(memory));
    memoryOnly = false;
  } catch {
    memoryOnly = true;
    /* Keep preferences for this page when browser storage is unavailable. */
  }
  for (const listener of listeners) listener();
}
export function onCosmetics(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

if (typeof window !== 'undefined')
  window.addEventListener('storage', (event) => {
    if (event.key === key || event.key === null) for (const listener of listeners) listener();
  });
