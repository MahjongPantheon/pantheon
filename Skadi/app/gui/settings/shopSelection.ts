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

import { backgroundIds, defaultShopItems } from '../../../../Common/shop';
import { sanitizeCosmetics, tileBackIds } from '../../../../Common/cosmetics';
import { setCosmetics } from './cosmetics';
import { isTableSurface, setTableSurface } from './tableSurface';

const key = 'skadi.shopSelection';
let memory: { personId: number; ids: string[] } | undefined;
let memoryOnly = false;
const listeners = new Set<() => void>();

function saved() {
  if (memoryOnly) return memory;
  try {
    const data = JSON.parse(localStorage.getItem(key) ?? 'null');
    if (data && Number.isInteger(data.personId) && Array.isArray(data.ids)) return data;
    return undefined;
  } catch {
    /* Optional local cache; Frey owns the saved selection. */
  }
  return memory;
}

export function selectedBackgrounds(): string[] {
  const ids = saved()?.ids ?? [];
  return backgroundIds.filter((id) => ids.includes('background:' + id));
}

export function applyShopSelection(ids: string[], personId: number) {
  const previous = selectedBackgrounds().join();
  memory = { personId, ids };
  try {
    localStorage.setItem(key, JSON.stringify(memory));
    memoryOnly = false;
  } catch {
    memoryOnly = true;
    /* Optional cache. */
  }
  const stick = ids.find((id) => id.startsWith('stick:'))?.slice(6);
  const back = ids.find((id) => id.startsWith('back:'))?.slice(5);
  setCosmetics({
    ...sanitizeCosmetics({ riichiStick: stick }),
    tileBack: tileBackIds.find((id) => id === back) ?? 'cedar',
  });
  const surface = ids.find((id) => id.startsWith('surface:'))?.slice(8);
  setTableSurface(isTableSurface(surface) ? surface : '1');
  if (previous !== selectedBackgrounds().join()) for (const listener of listeners) listener();
}

export function resetShopSelection(personId: number) {
  const cache = saved();
  applyShopSelection(cache?.personId === personId ? cache.ids : defaultShopItems, personId);
}

export function onShopSelection(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
