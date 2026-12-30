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

import type { GamingProfile } from 'tsclients/proto/mimir.pb';
import { i18n } from '../i18n';
import { yakuName } from '../gui/overlay/components/roundYaku';

export function achievementTitle(item: GamingProfile['achievements'][number]) {
  const [kind, value, target] = item.id.split('-');
  switch (kind) {
    case 'played': return i18n._nt(['Play %1 game', 'Play %1 games'], item.target, [item.target]);
    case 'won': return i18n._nt(['Win %1 game', 'Win %1 games'], item.target, [item.target]);
    case 'wind': {
      const wind = [i18n._t('East'), i18n._t('South'), i18n._t('West'), i18n._t('North')][Number(value)];
      return i18n._nt(['Win %1 game at %2 seat', 'Win %1 games at %2 seat'], item.target, [item.target, wind]);
    }
    case 'dora': return i18n._nt(['Collect %1 dora', 'Collect %1 dora'], item.target, [item.target]);
    case 'score': return i18n._nt(['Finish above %1 points %2 time', 'Finish above %1 points %2 times'], item.target, [Number(value).toLocaleString(i18n.locale), item.target]);
    case 'hand': if (value === 'dora' && target) return i18n._nt(['Win with %1 dora', 'Win with %1 dora'], item.target, [item.target]); break;
    case 'yakuman': return value === 'kazoe' ? i18n._t('Counted yakuman') : yakuName(value);
  }
  return item.title;
}
