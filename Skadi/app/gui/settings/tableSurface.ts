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

import { i18n } from '../../i18n';
import tealWeave from '../../../assets/surface/1.avif';
import linen from '../../../assets/surface/2.avif';
import brownFelt from '../../../assets/surface/3.avif';
import herringbone from '../../../assets/surface/4.avif';
import jadeVelvet from '../../../assets/surface/5.avif';
import blueFelt from '../../../assets/surface/6.avif';

export const tableSurfaces = [
  {
    id: '1',
    get name() {
      return i18n._t('Teal weave');
    },
    source: tealWeave,
  },
  {
    id: '2',
    get name() {
      return i18n._t('Linen');
    },
    source: linen,
  },
  {
    id: '3',
    get name() {
      return i18n._t('Brown felt');
    },
    source: brownFelt,
  },
  {
    id: '4',
    get name() {
      return i18n._t('Herringbone');
    },
    source: herringbone,
  },
  {
    id: '5',
    get name() {
      return i18n._t('Jade velvet');
    },
    source: jadeVelvet,
  },
  {
    id: '6',
    get name() {
      return i18n._t('Blue felt');
    },
    source: blueFelt,
  },
] as const;
export type TableSurface = (typeof tableSurfaces)[number]['id'];
const key = 'skadi.tableSurface';
const listeners = new Set<() => void>();

export function isTableSurface(value: unknown): value is TableSurface {
  return tableSurfaces.some((surface) => surface.id === value);
}

export function tableSurface(): TableSurface {
  try {
    const saved = localStorage.getItem(key);
    if (isTableSurface(saved)) return saved;
  } catch {
    /* Preferences are optional. */
  }
  return tableSurfaces[0].id;
}
export function setTableSurface(surface: TableSurface) {
  if (!isTableSurface(surface)) return;
  try {
    localStorage.setItem(key, surface);
  } catch {
    /* Optional. */
  }
  for (const listener of listeners) listener();
}
export function onTableSurface(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
